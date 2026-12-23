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

def mirrored(frames):
    """Turns a set drawn facing left to face right, as every set must: the renderer mirrors a foe that stands right of the
    hero, so a left-facing set walks tail first. Used on glazed frames."""
    return {key: f.transpose(Image.FLIP_LEFT_RIGHT) for key, f in frames.items()}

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
# The five heroes and the Kiln's foes moved to tools/kit/kitkiln.py (glaze palette, clay glaze, full frame sets, 11 Dec 2026).

# The other places' foes, 11 Dec 2026 glaze pass (art direction "fired clay, one hand", tools/kit/glaze.py and
# tools/kit/glazefx.py): every pixel goes into one of the shared ramps (clay, ash, ember, plus the place's two accents from
# client/style.ts ACCENTS), each figure gets the 1 px ink outline, and the packs' full frame sets (walk, idle, wind-up,
# strike, hit). One pixel grid: a pack is drawn at its own size or shrunk by area-averaging, never stretched (sets that
# were scaled up by 1.05-1.6 on 01 Dec now draw at the pack's own size). Each rule is (test on the pack pixel's
# hue 0-360, saturation, value) -> (ramp, lightness k); pixels no rule takes go to the set's body ramp, which also gets
# the lit-edge sheen. Court clay bodies keep ember cracks; the Coldmarrow's (where the fire died) and Wick iron have none.
# The part choices are the 01 Dec recolours (reds go: red is the foe-signal colour); the readability lessons stay: the
# Coldmarrow is the darkest floor, so its foes are pale on top; the Wrackline floor is teal, so its foes keep clay bodies;
# the Glarewell floor is pale, so the Inkpot stays dark; Filings stay dark iron on the Hammerdeep's pale floor.
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from glazefx import part_glaze, foe_full, crack_template
ALL = lambda h, s, v: True
notf = lambda t: (lambda h, s, v: not t(h, s, v))
redish = lambda smin=0.35, vmin=0.25: hue(330, 25, smin, vmin)
skin = hue(10, 45, 0.2, 0.3)

def tinted(f):
    """A hurt frame the pack flashed red or orange all over (the glaze would turn it ember, the danger colour; the renderer
    flashes hits itself)."""
    px = [p for p in f.convert('RGBA').getdata() if p[3] >= 128]
    hot = sum(1 for r, g, b, a in px if r > 150 and r > 1.6 * g and r > 1.6 * b)
    return bool(px) and hot / len(px) > 0.3

def gset(var, name, walk, atk, idle, hit, rules, body, k=1.0, impact=None, cracks=0, seed=0, crack='ember', left=False):
    # `left`: the pack draws this one facing left.
    impact = impact if impact is not None else min(len(atk) - 1, len(atk) // 2 + 1)
    hit = [f for f in hit if not tinted(f)] or None
    tpl = crack_template(seed, cracks)
    frames = {key: part_glaze(scale(solid(f.convert('RGBA')), k, box=True), rules, body, tpl, crack)
              for key, f in foe_full(walk, atk, impact, idle=idle, hit=hit).items()}
    sets.append((var, build(name, mirrored(frames) if left else frames, [])))

WW = 'free-werewolf-sprite-sheets-pixel-art/x/Black_Werewolf/'; MN = 'free-minotaur-sprite-sheet-pixel-art-pack/x/Minotaur_1/'
MW3 = 'medieval-warrior-pack-3/x/Medieval Warrior Pack 3/Sprites/'; WZ = 'free-wizard-sprite-sheets-pixel-art/x/'
EW3 = 'evil-wizard-3/x/Evil Wizard 3/Sprites/'
UW = 'free-underwater-enemies-pixel-art-character-pack/x/'; OJ = 'octopus-jellyfish-shark-and-turtle-free-sprite-pixel-art/x/'
MN2 = 'free-minotaur-sprite-sheet-pixel-art-pack/x/Minotaur_2/'; WWW = 'free-werewolf-sprite-sheets-pixel-art/x/White_Werewolf/'
FV = WZ + 'Fire vizard/'; GB = MC + 'Goblin/'
DE = 'free-enemy-sprite-sheets-pixel-art/x/'; RM = 'free-monster-sprites-pixel-art/x/PNG/'
def files(path, prefix):
    """Loose numbered frames on one shared canvas (Idle1.png, Idle2.png ...), kept as drawn so the body stays put."""
    import glob, re
    fs = sorted(glob.glob(P + '/' + path + prefix + '[0-9]*.png'), key=lambda f: int(re.findall(r'(\d+)\.png$', f)[0]))
    return [Image.open(f).convert('RGBA') for f in fs]
st = lambda path: strip(path)

# The Foundry: verdigris + rust on clay.
# Kettle (charger): CraftPix Free Werewolf, the black one, runs its lane on all fours. Rust body, ember eyes.
gset('KETTLE_KIT', 'ashbuck', st(WW + 'Run.png'), st(WW + 'Run+Attack.png'), st(WW + 'Idle.png'), st(WW + 'Hurt.png'),
     [(hue(330, 25, 0.35, 0.3), 'ember', 1.2)], ('rust', 1.35), k=0.7, cracks=1, seed=21)
# Ballast (brute): CraftPix Free Minotaur 1 (the 3D anchor is drawn beside it). Clay hide, verdigris steel, rust reds.
gset('BALLAST_KIT', 'ballast', st(MN + 'Walk.png'), st(MN + 'Attack.png'), st(MN + 'Idle.png'), st(MN + 'Hurt.png'),
     [(hue(330, 359, 0.3), 'rust', 1.0), (notf(hue(0, 60, 0.07, 0.0)), 'verdigris', 1.2)], ('clay', 1.25), k=0.85, cracks=2, seed=22)
# Platter (shielder): LuizMelo Medieval Warrior Pack 3 (the 3D platter shield is drawn in front). Verdigris mail, clay.
gset('PLATTER_KIT', 'ashwall', st(MW3 + 'Run.png'), st(MW3 + 'Attack1.png'), st(MW3 + 'Idle.png'), st(MW3 + 'Get Hit.png'),
     [(hue(190, 260, 0.1, 0.0), 'verdigris', 1.1)], ('clay', 1.0), cracks=2, seed=23)
# Glass Warden (caster): CraftPix Free Wizard, Wanderer Magician; Mirror Ward is its sphere cast. A verdigris glaze over clay.
gset('GWARD_KIT', 'glassWarden', st(WZ + 'Wanderer Magican/Walk.png'), st(WZ + 'Wanderer Magican/Attack_2.png'), st(WZ + 'Wanderer Magican/Idle.png'), st(WZ + 'Wanderer Magican/Hurt.png'),
     [(hue(180, 260, 0.3, 0.45), 'verdigris', 1.4), (skin, 'clay', 1.0)], ('verdigris', 1.3), cracks=1, seed=24)
# Sluice Crawler (bomber): LuizMelo MCF 2 Slime in verdigris.
gset('CRAWL_KIT', 'sluiceCrawler', st(M2 + 'Slime/walk.png'), st(M2 + 'Slime/attack.png')[:8], st(M2 + 'Slime/idle.png'), st(M2 + 'Slime/hurt.png'),
     [], ('verdigris', 1.1))
# Twin Jugs (twist): MCF 2 Mimic, clay; one jug's reds go rust, the other's verdigris, so the pair reads as two.
_mim = (st(M2 + 'Mimic/walk.png'), st(M2 + 'Mimic/attack_1.png'), st(M2 + 'Mimic/idle_transformed.png'), st(M2 + 'Mimic/hurt.png'))
gset('JUGA_KIT', 'emberTwin', *_mim, [(hue(250, 359, 0.08, 0.0), 'rust', 1.2)], ('clay', 1.0), cracks=1, seed=25)
gset('JUGB_KIT', 'emberTwinB', *_mim, [(hue(250, 359, 0.08, 0.0), 'verdigris', 1.1)], ('clay', 1.0), cracks=1, seed=26)

# The Glarewell: brass (the gold ramp) + lens violet.
# Inkpot (swarm): MCF 2 Rat, a black-glazed pot with a violet sheen (kept dark on the pale floor).
gset('INKPOT_KIT', 'shade', st(M2 + 'Rat/run.png'), st(M2 + 'Rat/attack_bite.png'), st(M2 + 'Rat/idle.png'), st(M2 + 'Rat/hurt.png'),
     [(redish(), 'ember', 1.0), (lambda h, s, v: v >= 0.7, 'lens', 0.85)], ('lens', 0.5))
# Lensbearer (caster): CraftPix Free Wizard, Lightning Mage; Glare is its staff beam. Lens robe, brass trim, white-hot bolt.
gset('LENSB_KIT', 'lensbearer', st(WZ + 'Lightning Mage/Walk.png'), st(WZ + 'Lightning Mage/Attack_2.png'), st(WZ + 'Lightning Mage/Idle.png'), st(WZ + 'Lightning Mage/Hurt.png'),
     [(hue(40, 70, 0.4, 0.75), 'gold', 1.4), (hue(330, 25, 0.25, 0.0), 'gold', 1.25), (hue(30, 60, 0.2, 0.0), 'clay', 1.2)], ('lens', 1.0), k=0.85, cracks=1, seed=27)
# Brandkeeper (bomber): LuizMelo Evil Wizard 3. Lens-violet cloak, brass bolt, clay body.
gset('BRANDK_KIT', 'brandkeeper', st(EW3 + 'Walk.png'), st(EW3 + 'Attack.png'), st(EW3 + 'Idle.png'), st(EW3 + 'Get hit.png'),
     [(hue(330, 25, 0.3, 0.0), 'lens', 0.85), (hue(180, 260, 0.3, 0.5), 'gold', 1.1)], ('clay', 1.0), cracks=1, seed=28)

# The Coldmarrow: frost + the one warm coal (eyes). Pale frost on top, steel and slate below; no ember cracks.
# Rimehound (charger): CraftPix Free Werewolf, the white one.
gset('RHOUND_KIT', 'rimehound', st(WWW + 'Run.png'), st(WWW + 'Run+Attack.png'), st(WWW + 'Idle.png'), st(WWW + 'Hurt.png'),
     [(redish(0.3, 0.3), 'ember', 1.2), (lambda h, s, v: v >= 0.62, 'frost', 1.0)], ('steel', 1.25), k=0.6)
# Snuffer (swarm): CraftPix sea pack Jellyfish, a floating bell that drinks light.
gset('SNUFF_KIT', 'snuffer', st(OJ + '1/Walk.png'), st(OJ + '1/Attack.png'), st(OJ + '1/Idle.png'), st(OJ + '1/Hurt.png'),
     [(lambda h, s, v: v >= 0.8, 'frost', 1.0), (hue(250, 300, 0.2, 0.55), 'iron', 1.0)], ('steel', 1.0))
# Frost Jar (brute): CraftPix Free Minotaur 2: clay gone cold (whetstone ash, frost where lit), bone horns, steel axe.
gset('FJAR_KIT', 'frostWarden', st(MN2 + 'Walk.png'), st(MN2 + 'Attack.png'), st(MN2 + 'Idle.png'), st(MN2 + 'Hurt.png'),
     [(redish(0.75, 0.3), 'ember', 1.0), (lambda h, s, v: s < 0.25 and v > 0.7, 'ash', 1.1), (hue(10, 50, 0.2, 0.62), 'frost', 1.0),
      (hue(10, 50, 0.15, 0.0), 'ash', 1.1)], ('steel', 1.2), k=0.75)
# Hoarfrost Weaver (caster): CraftPix Free Wizard, Fire Vizard; Frost Lace is its flame-jet cast. Slate robe, frost jet.
gset('WEAVER_KIT', 'hoarfrostWeaver', st(FV + 'Walk.png'), st(FV + 'Attack_2.png'), st(FV + 'Idle.png'), st(FV + 'Hurt.png'),
     [(hue(15, 50, 0.45, 0.55), 'frost', 1.15), (lambda h, s, v: v >= 0.85, 'frost', 1.0), (hue(10, 45, 0.15, 0.25), 'ash', 1.1)], ('slate', 1.5))
# Dimhorn (twist): LuizMelo MCF Goblin (the 3D view adds the horn). Steel skin, soot leathers, bone eyes.
gset('DIMHORN_KIT', 'dimhorn', st(GB + 'Run.png'), st(GB + 'Attack.png'), st(GB + 'Idle.png'), st(GB + 'Take Hit.png'),
     [(hue(45, 70, 0.4, 0.6), 'ash', 1.2), (hue(70, 160, 0.15, 0.0), 'steel', 1.35), (lambda h, s, v: v >= 0.85, 'frost', 1.0)], ('ash', 0.6))

# The Wrackline: sea slate + lantern amber on warm clay bodies (a teal body sinks into the water floor).
# Shoal Lurker (charger): CraftPix sea pack Anglerfish. Clay body, slate fins, amber lure.
gset('LURK_KIT', 'shoalLurker', st(OJ + '4/Walk.png'), st(OJ + '4/Attack.png'), st(OJ + '4/Idle.png'), st(OJ + '4/Hurt.png'),
     [(lambda h, s, v: v >= 0.85, 'ash', 1.1), (hue(160, 260, 0.15, 0.4), 'amber', 1.0), (notf(hue(0, 60, 0.1, 0.45)), 'slate', 1.25)], ('clay', 1.0))
# Barge Hauler (caster): CraftPix Free Underwater Enemies, the spear fishman. Clay scales, slate leathers, amber spear tip.
gset('HAUL_KIT', 'bargeHauler', st(UW + '2/Walk.png'), st(UW + '2/Attack.png'), st(UW + '2/Idle.png'), st(UW + '2/Hurt.png'),
     [(hue(15, 45, 0.35, 0.6), 'amber', 1.0), (hue(0, 50, 0.15, 0.0), 'slate', 1.2)], ('clay', 1.3), cracks=1, seed=31)
# Bilge Pot (spitter): CraftPix sea pack Octopus, a bulb in a pot that lobs. Clay where lit, slate in shade.
gset('BILGE_KIT', 'bilgePot', st(OJ + '6/Walk.png'), st(OJ + '6/Attack.png'), st(OJ + '6/Idle.png'), st(OJ + '6/Hurt.png'),
     [(lambda h, s, v: v >= 0.97, 'amber', 1.0), (lambda h, s, v: v < 0.55, 'slate', 1.3)], ('clay', 0.95), cracks=1, seed=32)
# Bollard (brute): CraftPix Free Underwater Enemies, the big fishman. Clay scales, slate leathers.
gset('BOLL_KIT', 'bollard', st(UW + '1/Walk.png'), st(UW + '1/Attack.png'), st(UW + '1/Idle.png'), st(UW + '1/Hurt.png'),
     [(hue(0, 50, 0.15, 0.0), 'slate', 1.2)], ('clay', 1.3), cracks=2, seed=33)
# Conchblower (twist): CraftPix Free Underwater Enemies, the mermaid with a staff (the 3D view carries the conch).
gset('CONCH_KIT', 'conchblower', st(UW + '4/Walk.png'), st(UW + '4/Attack.png'), st(UW + '4/Idle.png'), st(UW + '4/Hurt.png'),
     [(redish(0.35, 0.25), 'amber', 1.1), (hue(180, 260, 0.2, 0.0), 'slate', 0.9)], ('clay', 1.0))

# The Hammerdeep: Court clay that has looted the town's armoury: clay big shape, stolen iron and blued steel trim.
# Andiron (charger): CraftPix Free Desert Enemy Hyena. Clay fur, iron mane and spots, ember eyes.
gset('ANDIRON_KIT', 'andiron', st(DE + '2 Hyena/Hyena_walk.png'), st(DE + '2 Hyena/Hyena_attack.png'), st(DE + '2 Hyena/Hyena_idle.png'), st(DE + '2 Hyena/Hyena_hurt.png'),
     [(hue(340, 15, 0.45, 0.3), 'ember', 1.2), (lambda h, s, v: v < 0.36, 'iron', 1.5)], ('clay', 1.0), cracks=1, seed=41, left=True)
# Anvil Guard (caster, Ground Pound): CraftPix Free RPG Monster Demon. Clay plates, blued steel hide, iron horns.
gset('ANVILG_KIT', 'anvilGuard', files(RM + 'demon/', 'Walk'), files(RM + 'demon/', 'Attack'), files(RM + 'demon/', 'Idle'), files(RM + 'demon/', 'Hurt'),
     [(hue(45, 70, 0.5, 0.75), 'ember', 1.0), (hue(0, 40, 0.45, 0.2), 'clay', 0.95), (hue(35, 60, 0.15, 0.6), 'iron', 1.0)], ('steel', 1.6), k=0.6, cracks=2, seed=42)
# Solder Pot (mender, stands still): CraftPix Free Wizard, Fire Wizard; the start of its flame jet is the solder mend.
gset('SOLDER_KIT', 'solderPot', st(FV + 'Idle.png'), st(FV + 'Flame_jet.png')[1:6], st(FV + 'Idle.png'), st(FV + 'Hurt.png'),
     [(hue(20, 60, 0.5, 0.7), 'gold', 1.4), (hue(340, 30, 0.5, 0.45), 'ember', 1.0), (lambda h, s, v: v < 0.3, 'clay', 1.9)], ('steel', 1.2), k=0.8)
# Banded Jar (brute): CraftPix Free Desert Enemy Mummy. Clay wraps, blued steel hoops, iron blade.
gset('BJAR_KIT', 'bandedJar', st(DE + '5 Mummy/Mummy_walk.png'), st(DE + '5 Mummy/Mummy_attack.png'), st(DE + '5 Mummy/Mummy_idle.png'), st(DE + '5 Mummy/Mummy_hurt.png'),
     [(hue(170, 200, 0.3, 0.6), 'iron', 1.1), (hue(190, 260, 0.2, 0.0), 'steel', 1.2), (hue(15, 50, 0.4, 0.4), 'steel', 0.9)], ('clay', 0.95), cracks=2, seed=43, left=True)
# Filings (swarm): CraftPix Free Desert Enemy Scorpion, dark crawling iron.
gset('FILINGS_KIT', 'filings', st(DE + '3 Scorpio/Scorpio_walk.png'), st(DE + '3 Scorpio/Scorpio_attack.png'), st(DE + '3 Scorpio/Scorpio_idle.png'), st(DE + '3 Scorpio/Scorpio_hurt.png'),
     [(hue(340, 30, 0.4, 0.3), 'ember', 1.2), (lambda h, s, v: v >= 0.55, 'iron', 0.9)], ('iron', 0.75), left=True)

ts = ['// Generated by tools/kit/kitsprites.py, do not edit. Free sprites by LuizMelo, Atari Boy, CraftPix, Peter Zhang (docs/art/credits.md),',
      '// recoloured. Two chars a pixel (palette index in KIT_CH), "~" + two chars = a run of transparent pixels.',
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
