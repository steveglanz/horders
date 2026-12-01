# Builds client/hd2d/kitsprites.ts: free pixel-art sprites (credits in docs/art/credits.md), recoloured to our class
# colours and the Kiln's clay. Packs are not in the repo: download each with tools/kit/itch.cjs and unzip into <packs>/<slug>/x.
# usage: python3 -I tools/kit/kitsprites.py <packs dir> client/hd2d/kitsprites.ts <contact-sheet.png>
import sys, colorsys, json
from PIL import Image
P = sys.argv[1]
CH = "0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz"

def strip(path, fw=None, row=None, fh=None, n=None):
    im = Image.open(P + '/' + path).convert('RGBA')
    if row is not None:
        im = im.crop((0, row * fh, im.width, row * fh + fh))
    fw = fw or im.height
    fr = [im.crop((i * fw, 0, i * fw + fw, im.height)) for i in range(im.width // fw)]
    fr = [f for f in fr if f.getbbox()]
    return fr[:n] if n else fr

def frames_dir(path, n=None):
    """Loose numbered frames (one PNG each), trimmed per animation: aligned on a shared canvas by the median left edge
    and bottom of their opaque pixels, so a muzzle flash or a reach to the right doesn't shift the body."""
    import glob
    fr = [Image.open(f).convert('RGBA') for f in sorted(glob.glob(P + '/' + path + '/*.png'))]
    bb = [f.getbbox() for f in fr]
    ml = sorted(b[0] for b in bb)[len(bb) // 2]; mb = sorted(b[3] for b in bb)[len(bb) // 2]
    out = []
    for f in fr:
        c = Image.new('RGBA', (220, 170)); c.paste(f, (40 - ml, 160 - mb), f); out.append(c)
    return out[:n] if n else out

def lying(f):
    """A down frame for packs without a death animation: the standing frame turned onto its back, feet kept on the floor."""
    b = f.getbbox(); body = f.crop(b).rotate(90, expand=True)
    c = Image.new('RGBA', f.size); c.paste(body, (b[0], b[3] - body.height), body); return c

def pick(fr, k):
    if k >= len(fr): return [fr[i % len(fr)] for i in range(k)]
    return [fr[round(i * (len(fr) - 1) / max(1, k - 1))] if k > 1 else fr[0] for i in range(k)]

def hx(c): return tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))

def recolour(f, rules):
    """rules: list of (test(h,s,v)->bool, target hex, sat_mul). Keeps each pixel's value, takes target hue/sat."""
    f = f.copy(); px = f.load()
    for y in range(f.height):
        for x in range(f.width):
            r, g, b, a = px[x, y]
            if a < 128: px[x, y] = (0, 0, 0, 0); continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            for test, tgt, vm in rules:
                if test(h * 360, s, v):
                    th, ts, tv = colorsys.rgb_to_hsv(*hx(tgt))
                    nv = min(1, v * vm)
                    rr, gg, bb = colorsys.hsv_to_rgb(th, ts * (0.6 + 0.4 * min(1, s * 2 + 0.3)), nv)
                    px[x, y] = (int(rr * 255), int(gg * 255), int(bb * 255), 255); break
            else:
                px[x, y] = (r, g, b, 255)
    return f

def scale(f, k, box=False):
    if k == 1: return f
    if k == 0.5:  # exact halving: average each 2x2 block (keeps soft-shaded art's detail better than dropping pixels)
        return f.resize((f.width // 2, f.height // 2), Image.BOX)
    if box and k < 1:  # other shrinks: area-average too
        return f.resize((max(1, round(f.width * k)), max(1, round(f.height * k))), Image.BOX)
    return f.resize((max(1, round(f.width * k)), max(1, round(f.height * k))), Image.NEAREST)

def solid(f):
    """Drops half-transparent pixels and makes the rest opaque (the renderer has no partial alpha)."""
    px = f.load()
    for y in range(f.height):
        for x in range(f.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return f

def build(name, anims, rules, k=1.0, colours=None, dim=1.0):
    # box: shrink by averaging (then `colours` folds the in-between shades back into one small palette)
    frames = {key: solid(scale(recolour(f, rules), k, box=colours is not None)) for key, f in anims.items()}
    if dim != 1:  # brighter packs than LuizMelo's wash out under the hero lamp
        frames = {key: Image.merge('RGBA', [c.point(lambda v: int(v * dim)) for c in f.split()[:3]] + [f.getchannel('A')]) for key, f in frames.items()}
    if colours:  # box-scaled art makes in-between colours: share one small palette across every frame
        keys = list(frames); W0 = max(f.width for f in frames.values()); H0 = max(f.height for f in frames.values())
        atlas = Image.new('RGBA', (W0 * len(keys), H0))
        for i, key in enumerate(keys): atlas.paste(frames[key], (i * W0, 0))
        q = atlas.convert('RGB').quantize(colours, method=Image.MEDIANCUT).convert('RGB')
        for i, key in enumerate(keys):
            f = frames[key]; c = q.crop((i * W0, 0, i * W0 + f.width, f.height)).convert('RGBA'); c.putalpha(f.getchannel('A')); frames[key] = solid(c)
    ref = frames.get('idle0') or frames.get('0')
    bx = ref.getbbox(); cx = (bx[0] + bx[2]) / 2; feet = bx[3]
    # canvas symmetric about cx, feet at H-4
    L = R = T = 0
    for f in frames.values():
        b = f.getbbox()
        L = max(L, cx - b[0]); R = max(R, b[2] - cx); T = max(T, feet - b[1])
    half = int(max(L, R)) + 2; W = half * 2; H = int(T) + 6
    pal, idx, out = [], {}, {}
    for key, f in frames.items():
        c = Image.new('RGBA', (W, H)); c.paste(f, (int(half - cx), int(H - 4 - feet)), f)
        s, run = [], 0
        for p in c.get_flattened_data() if hasattr(c, 'get_flattened_data') else c.getdata():
            if p[3] < 128: run += 1; continue
            while run: n = min(run, len(CH) ** 2 - 1); s.append('~' + CH[n // len(CH)] + CH[n % len(CH)]); run -= n
            hxs = '#%02x%02x%02x' % p[:3]
            if hxs not in idx: idx[hxs] = len(pal); pal.append(hxs)
            i = idx[hxs]; s.append(CH[i // len(CH)] + CH[i % len(CH)])
        out[key] = (''.join(s), c)
    return name, W, H, pal, out

def hero_anims(idle, run, atk, hit, death, guard=None, down=None):
    a = {}
    for i, f in enumerate(pick(idle, 4)): a['idle%d' % i] = f
    a['idle'] = idle[0]
    for i, f in enumerate(pick(run, 6)): a['walk%d' % i] = f
    at = atk; n = len(at)
    a['wind'] = at[max(0, n // 4 - 1)]; a['atk0'] = at[n // 3]; a['atk1'] = at[n // 2]; a['atk'] = at[min(n - 1, n // 2 + 1)]; a['settle'] = at[-1]
    a['hit'] = hit[0]; a['down'] = down or death[-1]; a['guard'] = guard or idle[0]
    for i, f in enumerate(pick(run, 4)): a['roll%d' % i] = f
    return a

def foe_anims(idle, atk, walk=None):
    a = {}
    src = walk or idle
    for i, f in enumerate(pick(src, 4)): a[str(i)] = f
    n = len(atk); a['wind'] = atk[max(0, n // 3 - 1)]; a['atk'] = atk[min(n - 1, n // 2 + 1)]
    return a

# hue helpers
def hue(lo, hi, smin=0.25, vmin=0.12):
    return lambda h, s, v: s >= smin and v >= vmin and (lo <= h <= hi if lo <= hi else (h >= lo or h <= hi))
grey = lambda vmin=0.3, smax=0.18: (lambda h, s, v: s <= smax and v >= vmin and v < 0.97)

BW_K = 1.0
CLOTH = dict(bulwark='#4c6585', duskblade='#6e3a5e', emberwright='#c27a2c', lumen='#e8dcc0', slagbinder='#6b6b3a')
CLAY = '#a5583a'; CLAYD = '#7a3b26'; EMBER = '#ff8a2a'
HK = 'hero-knight/x/Hero Knight/Sprites/'; MH = 'martial-hero-2/x/Martial Hero 2/Sprites/'; EW = 'evil-wizard/x/Evil Wizard/Sprites/'
WP = 'wizard-pack/x/Wizard Pack/'; HU = 'huntress-2/x/Huntress 2/Sprites/Character/'; MC = 'monsters-creatures-fantasy/x/Monsters_Creatures_Fantasy/'
M2 = 'monsters-creatures-fantasy-2/x/Monsters Creatures Fantasy 2/'; FW = 'fire-worm/x/Fire Worm/Sprites/Worm/'; SW = 'skull-wolf/x/Massacre Sprite Sheet.png'
FK = 'free-fantasy-knight/x/Spritesheet 128/Knight_1/'; MU = 'pixel-musketeer/x/png/'

sets = []
# Heroes
# Bulwark: Free Fantasy Knight (sword and shield). Attack 2 is a shield bash then a thrust; Defend's first frame (shield
# raised) is the guard frame. Steel and shield -> class slate blue, brown tabard -> brass.
sets.append(('BW_KIT', build('bw', hero_anims(strip(FK + 'Idle.png', 128), strip(FK + 'Walk.png', 128), strip(FK + 'Attack 2.png', 128), strip(FK + 'Hurt.png', 128), strip(FK + 'Dead.png', 128), guard=strip(FK + 'Defend.png', 128)[0]),
    [(hue(195, 250, 0.08, 0.2), CLOTH['bulwark'], 1.1), (hue(340, 30, 0.25, 0.2), '#c9a24a', 1.1)], k=BW_K)))
sets.append(('DB_KIT', build('db', hero_anims(strip(MH + 'Idle.png', 200), strip(MH + 'Run.png', 200), strip(MH + 'Attack1.png', 200), strip(MH + 'Take hit.png', 200), strip(MH + 'Death.png', 200)),
    [(hue(200, 260, 0.25), CLOTH['duskblade'], 1.25)])))
sets.append(('EW_KIT', build('ew', hero_anims(strip(EW + 'Idle.png', 150), strip(EW + 'Move.png', 150), strip(EW + 'Attack.png', 150), strip(EW + 'Take Hit.png', 150), strip(EW + 'Death.png', 150)),
    [(lambda h, s, v: (h >= 340 or h <= 12) and s > 0.45 and 0.25 < v < 0.75, CLOTH['emberwright'], 1.15)])))
sets.append(('LU_KIT', build('lu', hero_anims(strip(WP + 'Idle.png', 231), strip(WP + 'Run.png', 231), strip(WP + 'Attack1.png', 231), strip(WP + 'Hit.png', 231), strip(WP + 'Death.png', 231)),
    [(hue(250, 320, 0.3), CLOTH['lumen'], 1.35), (hue(180, 200, 0.4), '#ffd27a', 1.1)], k=0.62)))
# Slagbinder: Pixel Musketeer (a long hand-gun that fires a flame). No hit or death frames in the pack: the first shot
# frame stands in for hit, and the idle frame laid on its back is the down frame. Teal coat -> class olive, red coat and
# boots -> leather (red is the foe colour).
_mi, _mr, _ma = frames_dir(MU + 'idle'), frames_dir(MU + 'run'), frames_dir(MU + 'attack')
sets.append(('SB_KIT', build('sb', hero_anims(_mi, _mr, _ma, [_ma[0]], [_mi[0]], down=lying(_mi[0])),
    [(hue(160, 215, 0.25), CLOTH['slagbinder'], 1.1), (hue(345, 22, 0.45, 0.15), '#7a5232', 0.72)], k=0.5, colours=40, dim=0.8)))
# Kiln foes (clay + ember)
clayR = [(lambda h, s, v: True, None, 1)]
sets.append(('HOUND_KIT', build('cinderhound', foe_anims(strip(SW, 64, 0, 64), strip(SW, 64, 1, 64)),
    [(hue(230, 300, 0.15, 0.0), '#3a2422', 1.2), (grey(0.75, 0.25), '#e9b48a', 1.0), (hue(340, 30, 0.3), EMBER, 1.4), (hue(160, 210, 0.2), EMBER, 1.0)], k=0.8)))
sets.append(('URN_KIT', build('husk', foe_anims(strip(MC + 'Skeleton/Idle.png', 150), strip(MC + 'Skeleton/Attack.png', 150), strip(MC + 'Skeleton/Walk.png', 150)),
    [(grey(0.45, 0.3), '#d9a27a', 1.0), (grey(0.15, 0.3), CLAY, 1.1), (hue(15, 60, 0.2), CLAYD, 1.0)])))
sets.append(('CROCK_KIT', build('cinderBrute', foe_anims(strip(MC + 'Mushroom/Idle.png', 150), strip(MC + 'Mushroom/Attack.png', 150), strip(MC + 'Mushroom/Run.png', 150)),
    [(hue(340, 15, 0.4, 0.0), '#4a2a1e', 1.3), (lambda h, s, v: s < 0.35 and v > 0.45, CLAY, 0.95), (hue(0, 0, 2), EMBER, 1)], k=1.3)))
sets.append(('SPOUT_KIT', build('emberSpitter', foe_anims(strip(FW + 'Idle.png', 90), strip(FW + 'Attack.png', 90), strip(FW + 'Walk.png', 90)),
    [(hue(45, 90, 0.25), CLAY, 1.0)], k=0.85)))
sets.append(('CENSER_KIT', build('acolyte', foe_anims(strip(MC + 'Flying eye/Flight.png', 150), strip(MC + 'Flying eye/Attack.png', 150)),
    [(hue(330, 30, 0.3), CLAYD, 1.0), (grey(0.4, 0.3), '#e0b08a', 1.0)])))
sets.append(('SHERD_KIT', build('ashling', foe_anims(strip(M2 + 'Bat/fly.png', 87), strip(M2 + 'Bat/attack.png', 87)),
    [(lambda h, s, v: v < 0.5 and not (s > 0.5 and (h < 20 or h > 340)), '#7a3b26', 1.6)], k=0.7)))

# The Foundry (verdigris + rust on clay) and the Glarewell (polished brass + lens violet), 01 Dec 2026. Same rule as the
# Kiln: keep each pixel's value, take the place's hue; reds go (red is the foe-signal colour), hot effects go ember/brass.
VERD = '#3f8f7a'; RUST = '#8a4a2a'; BRASS = '#b8963e'; LENS = '#8c7bff'; INK = '#2a2236'
CLAYL = '#d9ae82'; CLAYM = '#b5835e'; CLAY0 = '#8e6248'
WW = 'free-werewolf-sprite-sheets-pixel-art/x/Black_Werewolf/'; MN = 'free-minotaur-sprite-sheet-pixel-art-pack/x/Minotaur_1/'
MW3 = 'medieval-warrior-pack-3/x/Medieval Warrior Pack 3/Sprites/'; WZ = 'free-wizard-sprite-sheets-pixel-art/x/'
EW3 = 'evil-wizard-3/x/Evil Wizard 3/Sprites/'
skin = hue(10, 45, 0.2, 0.3)
# Foundry
# Kettle (charger): CraftPix Free Werewolf, the black one; it runs its lane on all fours. Fur -> rust, eyes -> ember.
sets.append(('KETTLE_KIT', build('ashbuck', foe_anims(strip(WW + 'Idle.png'), strip(WW + 'Run+Attack.png'), strip(WW + 'Run.png')),
    [(hue(330, 25, 0.35, 0.3), EMBER, 1.2), (lambda h, s, v: True, RUST, 1.35)], k=0.7, colours=32)))
# Ballast (brute): CraftPix Free Minotaur 1; the 3D anchor is still drawn beside it. Hide -> clay, steel -> verdigris.
sets.append(('BALLAST_KIT', build('ballast', foe_anims(strip(MN + 'Idle.png'), strip(MN + 'Attack.png'), strip(MN + 'Walk.png')),
    [(hue(0, 60, 0.07, 0.0), CLAY0, 1.25), (hue(330, 359, 0.3), RUST, 1.0), (lambda h, s, v: True, VERD, 1.2)], k=0.85, colours=32)))
# Platter (shielder): LuizMelo Medieval Warrior Pack 3; the 3D platter shield is drawn in front of it. Mail -> verdigris.
sets.append(('PLATTER_KIT', build('ashwall', foe_anims(strip(MW3 + 'Idle.png'), strip(MW3 + 'Attack1.png'), strip(MW3 + 'Run.png')),
    [(hue(190, 260, 0.1, 0.0), VERD, 1.1), (hue(0, 50, 0.08, 0.2), CLAY, 0.95)], k=1.4)))
# Glass Warden (caster): CraftPix Free Wizard, Wanderer Magician; Mirror Ward is its sphere cast. Robe -> deep verdigris.
sets.append(('GWARD_KIT', build('glassWarden', foe_anims(strip(WZ + 'Wanderer Magican/Idle.png'), strip(WZ + 'Wanderer Magican/Attack_2.png'), strip(WZ + 'Wanderer Magican/Walk.png')),
    [(hue(180, 260, 0.3, 0.45), '#9fd8c8', 1.0), (skin, CLAYM, 1.0), (lambda h, s, v: v < 0.6, VERD, 1.6)], k=1.0)))
# Sluice Crawler (bomber): LuizMelo Monsters Creatures Fantasy 2 Slime; slime green -> verdigris.
sets.append(('CRAWL_KIT', build('sluiceCrawler', foe_anims(strip(M2 + 'Slime/idle.png'), strip(M2 + 'Slime/attack.png')[:8], strip(M2 + 'Slime/walk.png')),
    [(hue(60, 180, 0.2, 0.0), VERD, 1.1)], k=1.6)))
# Twin Jugs (twist): MCF 2 Mimic (a lidded box with teeth). One rust, one verdigris, so the pair reads as two.
_mim = (strip(M2 + 'Mimic/idle_transformed.png'), strip(M2 + 'Mimic/attack_1.png'), strip(M2 + 'Mimic/walk.png'))
sets.append(('JUGA_KIT', build('emberTwin', foe_anims(*_mim), [(hue(250, 359, 0.08, 0.0), RUST, 1.2)], k=1.05)))
sets.append(('JUGB_KIT', build('emberTwinB', foe_anims(*_mim), [(hue(250, 359, 0.08, 0.0), VERD, 1.1)], k=1.05)))
# Glarewell
# Inkpot (swarm): MCF 2 Rat in ink, with a lens-violet sheen on its lit edge (kept dark so it reads on the pale floor).
sets.append(('INKPOT_KIT', build('shade', foe_anims(strip(M2 + 'Rat/idle.png'), strip(M2 + 'Rat/attack_bite.png'), strip(M2 + 'Rat/run.png')),
    [(hue(330, 25, 0.35, 0.3), EMBER, 1.0), (lambda h, s, v: v >= 0.7, LENS, 0.85), (lambda h, s, v: True, INK, 1.0)], k=1.1)))
# Lensbearer (caster): CraftPix Free Wizard, Lightning Mage; Glare is its staff beam (Attack 2). Robe -> brass, bolt -> white-hot.
sets.append(('LENSB_KIT', build('lensbearer', foe_anims(strip(WZ + 'Lightning Mage/Idle.png'), strip(WZ + 'Lightning Mage/Attack_2.png'), strip(WZ + 'Lightning Mage/Walk.png')),
    [(hue(40, 70, 0.4, 0.75), '#ffe2a0', 1.0), (hue(330, 25, 0.25, 0.0), BRASS, 1.25), (hue(30, 60, 0.2, 0.0), CLAYL, 1.0)], k=0.85, colours=32)))
# Brandkeeper (bomber): LuizMelo Evil Wizard 3 (throws a skull-lit bolt). Red cloak -> lens violet, pale skin and hair -> bone.
sets.append(('BRANDK_KIT', build('brandkeeper', foe_anims(strip(EW3 + 'Idle.png'), strip(EW3 + 'Attack.png'), strip(EW3 + 'Walk.png')),
    [(hue(330, 25, 0.3, 0.0), LENS, 0.85), (hue(180, 260, 0.3, 0.5), BRASS, 1.1)], k=1.0)))

# The Coldmarrow (frost on cold clay; the coal is the only light) and the Wrackline (sea slate and lantern amber), 01 Dec
# 2026. Same rule again: keep each pixel's value, take the place's hue; reds go (foe-signal colour). The Coldmarrow is the
# darkest floor, so its foes are lit pale on top (frost and bone), never a dark body on black; eyes are coal or bone,
# never the Interrupt blue. The Wrackline's water floor is teal, so its foes keep warm clay bodies with slate and amber
# (a teal body sank into the floor in #964).
FROST = '#a9c8d8'; COAL = '#b4552a'; SLATE = '#2f4a55'; STEEL = '#3e5168'; WHET = '#7d7466'; BONE = '#ede3cf'; AMBER = '#d99a3e'
IRON2 = '#646c76'; IRON3 = '#8a929c'
UW = 'free-underwater-enemies-pixel-art-character-pack/x/'; OJ = 'octopus-jellyfish-shark-and-turtle-free-sprite-pixel-art/x/'
MN2 = 'free-minotaur-sprite-sheet-pixel-art-pack/x/Minotaur_2/'; WWW = 'free-werewolf-sprite-sheets-pixel-art/x/White_Werewolf/'
FV = 'free-wizard-sprite-sheets-pixel-art/x/Fire vizard/'; GB = MC + 'Goblin/'
redish = lambda smin=0.35, vmin=0.25: hue(330, 25, smin, vmin)
# Coldmarrow
# Rimehound (charger): CraftPix Free Werewolf, the white one, on all fours; pale fur -> frost, dark hide -> steel, eyes -> coal.
sets.append(('RHOUND_KIT', build('rimehound', foe_anims(strip(WWW + 'Idle.png'), strip(WWW + 'Run+Attack.png'), strip(WWW + 'Run.png')),
    [(redish(0.3, 0.3), COAL, 1.2), (lambda h, s, v: v >= 0.62, FROST, 1.0), (lambda h, s, v: True, STEEL, 1.25)], k=0.6, colours=32)))
# Snuffer (swarm): CraftPix sea pack Jellyfish, a floating bell that drinks light. Violet bell -> soot with a steel sheen,
# its lit crown and the bubbles -> frost.
sets.append(('SNUFF_KIT', build('snuffer', foe_anims(strip(OJ + '1/Idle.png'), strip(OJ + '1/Attack.png'), strip(OJ + '1/Walk.png')),
    [(lambda h, s, v: v >= 0.8, FROST, 1.0), (hue(250, 300, 0.2, 0.55), IRON3, 1.0), (lambda h, s, v: True, STEEL, 1.0)], k=1.5)))
# Frost Jar (brute): CraftPix Free Minotaur 2 (axe); tan hide -> clay gone cold (whetstone grey, frost where lit), horns
# -> bone, axe -> steel.
sets.append(('FJAR_KIT', build('frostWarden', foe_anims(strip(MN2 + 'Idle.png'), strip(MN2 + 'Attack.png'), strip(MN2 + 'Walk.png')),
    [(redish(0.75, 0.3), COAL, 1.0), (lambda h, s, v: s < 0.25 and v > 0.7, BONE, 1.0), (hue(10, 50, 0.2, 0.62), FROST, 1.0),
     (hue(10, 50, 0.15, 0.0), WHET, 1.1), (lambda h, s, v: True, STEEL, 1.2)], k=0.75, colours=32)))
# Hoarfrost Weaver (caster): CraftPix Free Wizard, Fire Vizard; Frost Lace is its flame-jet cast (Attack 2). Grey robe ->
# slate, orange trim and the jet -> frost, skin -> cold clay.
sets.append(('WEAVER_KIT', build('hoarfrostWeaver', foe_anims(strip(FV + 'Idle.png'), strip(FV + 'Attack_2.png'), strip(FV + 'Walk.png')),
    [(hue(15, 50, 0.45, 0.55), FROST, 1.15), (lambda h, s, v: v >= 0.85, FROST, 1.0), (hue(10, 45, 0.15, 0.25), WHET, 1.1),
     (lambda h, s, v: True, SLATE, 1.5)], k=1.0)))
# Dimhorn (twist): LuizMelo Monsters Creatures Fantasy Goblin, a crouched thing of the dark (the 3D view adds the horn on
# its crown). Green skin -> steel, leathers -> soot, yellow eyes -> bone.
sets.append(('DIMHORN_KIT', build('dimhorn', foe_anims(strip(GB + 'Idle.png'), strip(GB + 'Attack.png'), strip(GB + 'Run.png')),
    [(hue(45, 70, 0.4, 0.6), BONE, 1.0), (hue(70, 160, 0.15, 0.0), STEEL, 1.35), (lambda h, s, v: v >= 0.85, FROST, 1.0),
     (lambda h, s, v: True, '#3d2f28', 1.0)], k=1.3)))
# Wrackline
# Shoal Lurker (charger): CraftPix sea pack Anglerfish; body -> warm clay, fins -> slate, lure -> amber.
sets.append(('LURK_KIT', build('shoalLurker', foe_anims(strip(OJ + '4/Idle.png'), strip(OJ + '4/Attack.png'), strip(OJ + '4/Walk.png')),
    [(lambda h, s, v: v >= 0.85, BONE, 1.0), (hue(160, 260, 0.15, 0.4), AMBER, 1.0), (hue(0, 60, 0.1, 0.45), CLAYM, 1.0),
     (lambda h, s, v: True, SLATE, 1.25)], k=1.4)))
# Barge Hauler (caster): CraftPix Free Underwater Enemies, the spear fishman; Haul is its spear thrust. Grey scales ->
# warm clay, leathers -> slate, spear tip -> amber.
sets.append(('HAUL_KIT', build('bargeHauler', foe_anims(strip(UW + '2/Idle.png'), strip(UW + '2/Attack.png'), strip(UW + '2/Walk.png')),
    [(hue(15, 45, 0.35, 0.6), AMBER, 1.0), (hue(0, 50, 0.15, 0.0), SLATE, 1.2), (lambda h, s, v: True, CLAY0, 1.3)], k=1.4)))
# Bilge Pot (spitter): CraftPix sea pack Octopus, a bulb in a pot that lobs; red -> warm clay, dark side -> slate.
sets.append(('BILGE_KIT', build('bilgePot', foe_anims(strip(OJ + '6/Idle.png'), strip(OJ + '6/Attack.png'), strip(OJ + '6/Walk.png')),
    [(lambda h, s, v: v >= 0.97, AMBER, 1.0), (lambda h, s, v: v >= 0.55, CLAYM, 0.95), (lambda h, s, v: True, SLATE, 1.3)], k=1.3)))
# Bollard (brute): CraftPix Free Underwater Enemies, the big fishman (a slam punch). Grey scales -> warm clay, leathers -> slate.
sets.append(('BOLL_KIT', build('bollard', foe_anims(strip(UW + '1/Idle.png'), strip(UW + '1/Attack.png'), strip(UW + '1/Walk.png')),
    [(hue(0, 50, 0.15, 0.0), SLATE, 1.2), (lambda h, s, v: True, CLAY0, 1.3)], k=1.6)))
# Conchblower (twist): CraftPix Free Underwater Enemies, the mermaid with a staff (the 3D view carries the conch);
# tail -> slate, the staff's red orb -> amber, skin -> clay.
sets.append(('CONCH_KIT', build('conchblower', foe_anims(strip(UW + '4/Idle.png'), strip(UW + '4/Attack.png'), strip(UW + '4/Walk.png')),
    [(redish(0.35, 0.25), AMBER, 1.1), (hue(180, 260, 0.2, 0.0), SLATE, 0.75), (hue(10, 50, 0.15, 0.0), CLAYM, 1.0)], k=1.3)))

# Hammerdeep (01 Dec 2026): Court clay that has looted the town's armoury, so each foe keeps the Kiln clay as its big warm
# shape and wears stolen iron and Hammerdeep's blued armoury steel (ACCENTS.hammerdeep) as trim; eyes and fire go ember.
# They fight as Kiln foes (sim like()), so each takes its Kiln twin's size. Scrap Bin keeps its drawn set, like the Kiln's
# Wall Crack it is a split in a heap, and no free sprite fits.
STEEL = '#3e5168'; WHET = '#7d7466'; IRON = '#646c76'; IROND = '#414750'; IRONL = '#8a929c'; MELT = '#ffe2a0'
DE = 'free-enemy-sprite-sheets-pixel-art/x/'; RM = 'free-monster-sprites-pixel-art/x/PNG/'
def files(path, prefix):
    """Loose numbered frames on one shared canvas (Idle1.png, Idle2.png ...), kept as drawn so the body stays put."""
    import glob, re
    fs = sorted(glob.glob(P + '/' + path + prefix + '[0-9]*.png'), key=lambda f: int(re.findall(r'(\d+)\.png$', f)[0]))
    return [Image.open(f).convert('RGBA') for f in fs]
# Andiron (charger): CraftPix Free Desert Enemy Hyena. Fur -> clay, its dark mane and spots -> stolen iron, eyes -> ember.
sets.append(('ANDIRON_KIT', build('andiron', foe_anims(strip(DE + '2 Hyena/Hyena_idle.png'), strip(DE + '2 Hyena/Hyena_attack.png'), strip(DE + '2 Hyena/Hyena_walk.png')),
    [(hue(340, 15, 0.45, 0.3), EMBER, 1.2), (lambda h, s, v: v < 0.36, IROND, 1.5), (lambda h, s, v: True, CLAY, 0.8)], k=1.4)))
# Anvil Guard (caster, Ground Pound): CraftPix Free RPG Monster Demon, its overhead swing is the pound. Orange plates ->
# clay (the big warm shape), dark hide -> blued steel, horns and claws -> polished iron, eyes -> ember.
sets.append(('ANVILG_KIT', build('anvilGuard', foe_anims(files(RM + 'demon/', 'Idle'), files(RM + 'demon/', 'Attack'), files(RM + 'demon/', 'Walk')),
    [(hue(45, 70, 0.5, 0.75), EMBER, 1.0), (hue(0, 40, 0.45, 0.2), CLAY, 0.85), (hue(35, 60, 0.15, 0.6), IRONL, 0.95), (lambda h, s, v: True, STEEL, 1.6)], k=0.6, colours=32)))
# Solder Pot (mender, stands still): CraftPix Free Wizard, the Fire Wizard; the start of its flame jet is the solder mend. Robe ->
# clay, hood and sash -> blued steel, fire -> molten solder (white-hot).
sets.append(('SOLDER_KIT', build('solderPot', foe_anims(strip(WZ + 'Fire vizard/Idle.png'), strip(WZ + 'Fire vizard/Flame_jet.png')[1:6], strip(WZ + 'Fire vizard/Idle.png')),
    [(hue(20, 60, 0.5, 0.7), MELT, 1.0), (hue(340, 30, 0.5, 0.45), '#ffa040', 1.0), (lambda h, s, v: v < 0.3, CLAY0, 1.9), (lambda h, s, v: True, STEEL, 1.2)], k=0.8, colours=32)))
# Banded Jar (brute): CraftPix Free Desert Enemy Mummy. Wraps -> clay, its orange bands -> blued steel hoops (the jar's
# bands), blade -> polished iron.
sets.append(('BJAR_KIT', build('bandedJar', foe_anims(strip(DE + '5 Mummy/Mummy_idle.png'), strip(DE + '5 Mummy/Mummy_attack.png'), strip(DE + '5 Mummy/Mummy_walk.png')),
    [(hue(170, 200, 0.3, 0.6), IRONL, 1.0), (hue(190, 260, 0.2, 0.0), STEEL, 1.2), (hue(15, 50, 0.4, 0.4), STEEL, 0.9), (lambda h, s, v: True, CLAY, 0.85)], k=1.5)))
# Filings (swarm): CraftPix Free Desert Enemy Scorpion, dark crawling iron (pale grey sank into the pale floor).
sets.append(('FILINGS_KIT', build('filings', foe_anims(strip(DE + '3 Scorpio/Scorpio_idle.png'), strip(DE + '3 Scorpio/Scorpio_attack.png'), strip(DE + '3 Scorpio/Scorpio_walk.png')),
    [(hue(340, 30, 0.4, 0.3), EMBER, 1.2), (lambda h, s, v: v >= 0.55, IRON, 0.9), (lambda h, s, v: True, IROND, 0.75)], k=1.0)))

ts = ['// Generated by tools/kit/kitsprites.py, do not edit. Free sprites by LuizMelo, Atari Boy, CraftPix, Peter Zhang (docs/art/credits.md),',
      '// recoloured. Two chars a pixel (palette index in KIT_CH), "~" + two chars = a run of transparent pixels.',
      "import type { KitSet } from './kit';"]
sheet = []
for var, (name, W, H, pal, out) in sets:
    ts.append('export const %s: KitSet = %s;' % (var, json.dumps({'w': W, 'h': H, 'pal': pal, 'frames': {k: v[0] for k, v in out.items()}})))
    sheet.append((var, out)); print(var, W, H, len(pal), len(out))
open(sys.argv[2], 'w').write('\n'.join(ts) + '\n')
# contact sheet: idle + atk per set, 3x
rows = []
for var, out in sheet:
    ks = [k for k in ('idle0', 'walk2', 'wind', 'atk', 'hit', '0', '2') if k in out]
    rows.append([out[k][1] for k in ks])
S = 3; Wc = max(sum(c.width * S + 10 for c in r) for r in rows) + 10; Hc = sum(max(c.height for c in r) * S + 10 for r in rows) + 10
cv = Image.new('RGB', (Wc, Hc), (58, 46, 40)); y = 10
for r in rows:
    x = 10
    for c in r:
        bb = c.getbbox(); c2 = c.resize((c.width * S, c.height * S), Image.NEAREST); cv.paste(c2, (x, y), c2); x += c2.width + 10
    y += max(c.height for c in r) * S + 10
cv.save(sys.argv[3])
