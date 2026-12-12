# Builds client/hd2d/kitbosses.ts: free pixel-art sprites for the solo dungeon bosses (and the Iron Uncle), recoloured to
# each place. Credits in docs/art/credits.md. Packs are not in the repo: download each with tools/kit/itch.cjs <itch.io url>
# <packs>/<last part of the url> and unzip into <packs>/<that folder>/x (the Necromancer is a bare PNG: leave it beside the x folder).
# usage: python3 -I tools/kit/kitbosses.py <packs dir> client/hd2d/kitbosses.ts <contact-sheet.png>
# Its own script and output file so boss passes don't touch the places' sprite list (kitsprites.py): it reuses that
# script's helpers (strip, recolour, build, foe_anims, hue, ...) by running everything above its `sets = []` line.
import sys, os, re, glob, json
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kitsprites.py')).read()
exec(_src[:_src.index('\nsets = []')])
from PIL import Image, ImageOps

def seq(path):
    """Loose numbered frames (one PNG each, named like walk_1.png ... walk_12.png), in number order, on their own canvas."""
    fs = glob.glob(P + '/' + path + '/*.png')
    fs.sort(key=lambda f: int(re.findall(r'(\d+)\.png$', f)[0]))
    return [Image.open(f).convert('RGBA') for f in fs]

def flip(fr):
    """Mirrors frames drawn facing left (our sets face right; the renderer flips them)."""
    return [ImageOps.mirror(f) for f in fr]

DS = 'boss-demon-slime/x/boss_demon_slime_FREE_v1.0/individual sprites/'
FG = 'boss-frost-guardian/x/Frost_Guardian_FREE_v1.0/PNG files/'
CT = 'free-cthulu/x/free_cthulu/animations/PNG/'
MI = 'boss-minotaur/x/mino_v1.1_free/animations/'
EW2 = 'evil-wizard-2/x/EVil Wizard 2/Sprites/'

EMBER = '#ff8a2a'; CLAY = '#a5583a'; CLAYD = '#7a3b26'
VERD = '#3f8f7a'; RUST = '#8a4a2a'; BRASS = '#b8963e'; LENS = '#8c7bff'
FROST = '#a9c8d8'; COAL = '#b4552a'; SLATE = '#2f4a55'; AMBER = '#d99a3e'; STEEL = '#3e5168'; WHET = '#7d7466'; BONE = '#ede3cf'
CLAYM = '#b5835e'; CLAY0 = '#8e6248'
redish = lambda smin=0.35, vmin=0.25: hue(330, 25, smin, vmin)

sets = []
# --- Raid and group bosses (01 Dec, second pass) ---
def pre(path, prefix):
    """Loose frames named <prefix><n>.png in one folder that holds several animations (the CraftPix RPG monsters)."""
    fs = [f for f in glob.glob(P + '/' + path + prefix + '*.png') if re.match(re.escape(prefix) + r'\d+\.png$', os.path.basename(f))]
    fs.sort(key=lambda f: int(re.findall(r'(\d+)\.png$', f)[0]))
    return [Image.open(f).convert('RGBA') for f in fs]

def adm(path):
    """Admurin's strips: idle in 128 px cells, the rest in 384 px cells with the body at the same spot 128 px in (room
    for a tongue or a dust arc to the right). Every frame goes on a 384 px canvas so the body lines up across them."""
    im = Image.open(P + '/' + path).convert('RGBA')
    if im.width % 384 == 0: return [im.crop((i * 384, 0, i * 384 + 384, im.height)) for i in range(im.width // 384)]
    out = []
    for i in range(im.width // 128):
        c = Image.new('RGBA', (384, im.height)); f = im.crop((i * 128, 0, i * 128 + 128, im.height)); c.paste(f, (128, 0), f); out.append(c)
    return out

AG = 'bosses-gollux/x/Gollux/gollux_'
SK = 'skeleton-king/x/'
FR = 'bosses-frogger/x/Frogger/frogger_'
MED = 'free-monster-sprites-pixel-art/x/PNG/medusa/'

# 11 Dec 2026 glaze pass (art direction "fired clay, one hand"; same tools as the places' foes, tools/kit/glazefx.py):
# every pixel goes into one of the shared ramps (tools/kit/glaze.py), a 1 px ink outline, Court clay bodies carry ember
# cracks, and each boss gets the pack's full frame set (walk, idle, wind-up, blow and follow-through, hit) under the keys
# the renderer plays (renderer.ts posesOf). Rules are (test on the pack pixel's hue 0-360, saturation, value) -> (ramp,
# lightness k); pixels no rule takes go to the body ramp, which also gets the lit-edge sheen. Part choices are the 01 Dec
# recolours (reds go: red is the foe-signal colour; no gold on Glut, the Banked Coals' soak colour). Sizes unchanged: the
# Colossus, Glut and Fork stay doubled at decode (KitSet.up), the Regent at the pack's own size.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glazefx import part_glaze, foe_full, crack_template, pick
from glaze import RG

def bset(var, name, walk, atk, impact, idle, hit, rules, body, cracks=0, seed=0, post=None, wind=None):
    """`wind`: the one-frame wind-up pose older code shows (default the frame before the blow), picked by hand."""
    tpl = crack_template(seed, cracks); ff = foe_full(walk, atk, impact, idle=idle, hit=hit)
    if wind is not None: ff['wind'] = atk[wind]
    wk = [k for k in ff if re.fullmatch(r'wind\d+', k)]
    if len(wk) > 6:  # a long wind-up (the Uncle's 12) plays by its progress: 6 frames read the same, half the data
        wf = [ff.pop('wind%d' % i) for i in range(len(wk))]
        for i, f in enumerate(pick(wf, 6)): ff['wind%d' % i] = f
    frames = {key: part_glaze(f, rules, body, tpl) for key, f in ff.items()}
    if post: frames = {key: post(f) for key, f in frames.items()}
    sets.append((var, build(name, frames, [])))

def hatch(f):
    """Paints the Colossus's furnace hatch on his back (the pack's golem has none; 'hit its back, not its plates' must
    still read): a small ink-framed grate, white-hot inside, a quarter of the way in from the back (left) edge of the body at chest height, only over the body's own pixels.
    Drawn after the glaze, in glaze-ramp colours (ink frame, ember inside)."""
    f = f.copy(); b = f.getbbox(); px = f.load(); E = RG['ember']; ink = RG['ink'][0]
    w, h = b[2] - b[0], b[3] - b[1]; cx = b[0] + int(w * 0.27); cy = b[1] + int(h * 0.42)
    for y in range(cy - 4, cy + 5):
        for x in range(cx - 3, cx + 4):
            if not (0 <= x < f.width and 0 <= y < f.height) or px[x, y][3] < 128: continue
            edge = abs(y - cy) == 4 or abs(x - cx) == 3; bar = (y - cy) % 3 == 0
            px[x, y] = (ink if edge else E[4] if not bar else E[3]) + (255,)
    return f

# --- Solo dungeon bosses and the Iron Uncle (11 Dec glaze pass, same tools as the raid bosses below) ---
# Each boss keeps its 01 Dec part choices, now in the shared ramps with the 1 px ink outline and the pack's full frame
# set (walk, idle, wind-up, blow and follow-through, hit). One pixel grid: no fractional scale any more. Dowager Bellows
# (was x1.55) and Aunt Ebb (was x1.5) are doubled at decode (KitSet.up, as the Colossus, Glut and Fork); the Banked Queen
# (was x0.98) is at the pack's own size. Bodies were checked against each boss room's floor (the Regent lesson).
lowsat = lambda smax=0.15, vmin=0.0: (lambda h, s, v: s < smax and v >= vmin)
# The Kiln Mother (Kiln): chierit's Boss: Demon Slime, the horned fire demon with a cleaver. Orange-red body -> dark
# fired clay with ember cracks (orange sank into the warm brick floor, and red is the foe-signal colour); the horn
# flames, eyes and lava spots -> ember; the pale cleaver -> ash. Faces left. Cleave: the blade hauled up, then down.
_dc = flip(seq(DS + '03_demon_cleave'))
bset('KM_KIT', 'kilnMother', flip(seq(DS + '02_demon_walk')), _dc, 10, flip(seq(DS + '01_demon_idle')), flip(seq(DS + '04_demon_take_hit')),
     [(hue(30, 70, 0.5, 0.75), 'ember', 1.0), (lowsat(0.4, 0.55), 'ash', 1.0)], ('clay', 0.8), cracks=2, seed=61, wind=8)
# Dowager Bellows (Foundry): Clembod's Bringer of Death, hooded and long-armed with a sickle whose swing throws a wake
# (her steam). Soaked: robe -> verdigris, pale limbs -> wet clay, the red eye -> ember, the grey sickle and wake -> ash.
BD = 'bringer-of-death-free/x/Bringer-Of-Death/Individual Sprite/'
_ba = flip(seq(BD + 'Attack'))
bset('MAELRA_KIT', 'maelra', flip(seq(BD + 'Walk')), _ba, 5, flip(seq(BD + 'Idle')), flip(seq(BD + 'Hurt')),
     [(redish(0.4, 0.3), 'ember', 1.1), (hue(250, 330, 0.1, 0.5), 'clay', 1.05), (lowsat(0.1), 'ash', 1.0)], ('verdigris', 1.15), wind=3)
# The Glass Heir (Glarewell): LuizMelo's Evil Wizard 2, a cloaked caster whose spell rears up as a great shadow. Gold
# trim -> polished brass (gold ramp), cloak and shadow -> lens violet, the red eyes -> white-hot ember (the Glare).
_wa = strip(EW2 + 'Attack1.png', 250)
bset('HEIR_KIT', 'lensmother', strip(EW2 + 'Run.png', 250), _wa, 4, strip(EW2 + 'Idle.png', 250), strip(EW2 + 'Take hit.png', 250),
     [(redish(0.4, 0.3), 'ember', 1.5), (hue(20, 60, 0.3, 0.2), 'gold', 1.1)], ('lens', 1.6), wind=2)
# The Banked Queen (Coldmarrow): chierit's Boss: Frost Guardian, a hulking ice-crusted giant with a face in its chest.
# Ice -> frost (lit) and steel (shade); the leathers and bracers -> ash (whetstone); the reds -> banked coal (clay: ember read as foe-signal red).
# No cracks: she banked her fire. Faces left. Blow: the long punch at full reach.
_fa = flip(seq(FG + '1_atk'))
bset('QUEEN_KIT', 'nhevra', flip(seq(FG + 'walk')), _fa, 8, flip(seq(FG + 'idle')), flip(seq(FG + 'take_hit')),
     [(redish(0.35, 0.2), 'clay', 1.0), (hue(170, 250, 0.15, 0.0), 'steel', 1.2), (hue(0, 50, 0.1, 0.0), 'ash', 1.0),
      (lambda h, s, v: v < 0.62, 'steel', 1.2)], ('frost', 1.05), wind=5)
# Aunt Ebb (Wrackline): chierit's FREE Cthulu, the winged sea thing with a tentacled face; its swipe is the drain's
# pull. The water floor is teal: her body -> warm Court clay with an ember crack, the green wings -> slate with amber
# where they glowed, the violet shading -> clay.
_ca = seq(CT + '2atk')
bset('EBB_KIT', 'hessa', seq(CT + 'walk'), _ca, 4, seq(CT + 'idle'), seq(CT + 'hurt'),
     [(hue(70, 160, 0.3, 0.7), 'amber', 1.1), (hue(70, 160, 0.1, 0.0), 'slate', 1.15), (hue(160, 225, 0.3, 0.0), 'clay', 2.0)],
     ('clay', 1.4), cracks=1, seed=62, wind=1)
# The Iron Uncle (Hammerdeep, group): chierit's Boss: Minotaur, a great axe-man in wraps. Court clay in stolen Wick
# iron: hide -> clay with ember cracks, hair -> ash (whetstone), the axe's red haft bands and the grey axe -> iron, the
# plum breeches -> steel. The pack has no hit animation (the hit flash stays).
_ma = seq(MI + 'atk_1')
bset('UNCLE_KIT', 'ondrel', seq(MI + 'walk'), _ma, 13, seq(MI + 'idle'), None,
     [(hue(0, 20, 0.65, 0.3), 'iron', 1.0), (hue(25, 45, 0.4, 0.95), 'ash', 1.0), (hue(285, 350, 0.4, 0.0), 'steel', 1.6),
      (lowsat(0.15), 'iron', 1.5)], ('clay', 1.15), cracks=2, seed=63, wind=2)

grey = lambda h, s, v: s < 0.25 and v > 0.4
# The Colossus (Smeltery raid): Admurin's Bosses - Gollux, a hunched boulder golem whose overhead double-fist slam is
# his blow. Maroon rock -> Court clay with ember cracks, the dark joints -> ash shadow, the grey dust arc of the slam ->
# pale ash. A furnace hatch on his back (hatch()). Wind: fists hauled up over his head; blow: the slam and its dust.
_ga = adm(AG + 'attack_B.png')[:11]
COL = [(grey, 'ash', 1.3), (hue(300, 340, 0.4, 0.2), 'clay', 0.85), (hue(250, 300, 0.2, 0.0), 'ash', 0.7)]
_col = lambda rules, var, name: bset(var, name, adm(AG + 'move.png'), _ga, 5, adm(AG + 'idle.png'), adm(AG + 'hit.png'),
                                      rules, ('clay', 1.25), cracks=2, seed=51, post=hatch)
_col(COL, 'COLOSSUS_KIT', 'colossusRaid')
# Meltdown: the same body with the dark seams between the boulders running molten.
_col(COL[:2] + [(hue(250, 300, 0.2, 0.0), 'ember', 5.5)], 'COLOSSUS_MELT_KIT', 'colossusMelt')
# The Furnace Regent (Flue raid): Gadgames' Skeleton King, a crowned king in a long state robe, whose "King's Decree"
# (an arm flung out, a spark at the fingertip) is his Last Word. Crimson robe -> dark rust (oxblood), bones -> ash, the
# crown's gold -> the gold ramp, fire and the spark -> ember. The pack has no standing idle (its idle sits on a throne),
# so he stands on his first walk frame; hit = the Headache (a hand flung to his skull). Abdicating: the crown goes soot.
_rw = seq(SK + 'Skeleton_King_Walking'); _ra = seq(SK + 'Skeleton_King_The_Kings_Decree'); _rh = seq(SK + 'Skeleton_King_Headache (1)')[3:7]
REG = [(hue(330, 15, 0.5, 0.12), 'rust', 2.0), (hue(15, 40, 0.6, 0.6), 'ember', 1.0), (hue(40, 70, 0.35, 0.3), 'gold', 1.1),
       (lambda h, s, v: s < 0.2 and v > 0.55, 'ash', 1.1)]
bset('REGENT_KIT', 'regentRaid', _rw, _ra, 5, None, _rh, REG, ('ash', 0.75))
bset('REGENT_ABD_KIT', 'regentAbdicate', _rw, _ra, 5, None, _rh, [(hue(15, 70, 0.35, 0.3), 'ash', 0.45)] + REG, ('ash', 0.75))
# Uncle Glut (Strongroom raid): Admurin's Bosses - Frogger, a squat toad all belly and mouth whose tongue lash is his
# Chomp. Green hide -> dark Court clay with ember cracks (the warm bone floor needs a dark bulk), the pale belly -> vault
# iron (the strongroom is his gut), the pink tongue -> ember, the yellow eye -> ember. No gold.
bset('GLUT_KIT', 'vorhulm', adm(FR + 'move.png'), adm(FR + 'tongue.png'), 3, adm(FR + 'idle.png'), adm(FR + 'hurt.png'),
     [(hue(290, 345, 0.3, 0.3), 'ember', 1.5), (hue(50, 70, 0.5, 0.7), 'ember', 1.2), (hue(35, 60, 0.2, 0.55), 'iron', 1.0),
      (hue(15, 34, 0.35, 0.0), 'iron', 0.8), (hue(0, 14, 0.35, 0.0), 'ink', 1.0)], ('clay', 0.8), cracks=2, seed=52)
# Cousin Fork (Ashvents): CraftPix's Medusa, a woman on a serpent's coil with a crown of writhing hair: the hair ->
# flame (ember), the body -> charred clay (the Ashvents floor is pale ash), the coil -> dark clay. Wind: reared back;
# blow: the lunge with the hair flaring.
bset('FORK_KIT', 'ysmeret', pre(MED, 'Walk'), pre(MED, 'Attack'), 4, pre(MED, 'Idle'), pre(MED, 'Hurt'),
     [(hue(75, 125, 0.4, 0.45), 'ember', 1.25), (hue(75, 125, 0.4, 0.0), 'ember', 0.8), (hue(45, 74, 0.4, 0.0), 'ash', 0.5),
      (hue(5, 44, 0.6, 0.0), 'clay', 0.7)], ('clay', 0.75), cracks=1, seed=53)

# Sets doubled when decoded (kit.ts KitSet.up): kept at the pack's own pixel size in the file, a quarter of the data.
UP = {'MAELRA_KIT': 2, 'EBB_KIT': 2, 'COLOSSUS_KIT': 2, 'COLOSSUS_MELT_KIT': 2, 'GLUT_KIT': 2, 'FORK_KIT': 2}
ts = ['// Generated by tools/kit/kitbosses.py, do not edit. Free boss sprites by chierit (CC-BY 4.0), LuizMelo (CC0),',
      '// Clembod, Admurin, Gadgames and CraftPix (docs/art/credits.md), recoloured. Same encoding as kitsprites.ts.',
      "import type { KitSet } from './kit';"]
sheet = []
for var, (name, W, H, pal, out) in sets:
    d = {'w': W, 'h': H, 'pal': pal, 'frames': {k: v[0] for k, v in out.items()}}
    if var in UP: d['up'] = UP[var]
    ts.append('export const %s: KitSet = %s;' % (var, json.dumps(d)))
    sheet.append((var, out)); print(var, W, H, len(pal), len(out))
open(sys.argv[2], 'w').write('\n'.join(ts) + '\n')
rows = [[out[k][1] for k in out] for var, out in sheet]
S = 2; Wc = max(sum(c.getbbox()[2] - c.getbbox()[0] + 12 for c in r) for r in rows) * S + 20
Hc = sum(max(c.height for c in r) * S + 10 for r in rows) + 10
cv = Image.new('RGB', (Wc, Hc), (58, 46, 40)); y = 10
for r in rows:
    x = 10
    for c in r:
        b = c.getbbox(); c = c.crop((b[0], 0, b[2], c.height)); c2 = c.resize((c.width * S, c.height * S), Image.NEAREST); cv.paste(c2, (x, y), c2); x += c2.width + 12 * S
    y += max(c.height for c in r) * S + 10
cv.save(sys.argv[3])
