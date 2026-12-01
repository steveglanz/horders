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

def _a(k, idle, atk, walk, wind, blow):
    """foe_anims, with `wind` (shown while any swing or cast winds up) and `atk` (the blow) picked by hand per boss."""
    a = foe_anims(idle, atk, walk)
    a['wind'] = atk[wind]; a['atk'] = atk[blow]
    return a

sets = []
# The Kiln Mother: chierit's Boss: Demon Slime (free version), the horned fire demon with a cleaver, at its own pixel
# size. Its orange-red body goes to dark fired clay (an orange body sank into the Kiln's warm brick floor, as her drawn
# set found; red is also the foe-signal colour); the flames on its horns and its eyes stay bright. Cleave: the blade hauled up, then brought down.
_di, _dw, _dc = seq(DS + '01_demon_idle'), seq(DS + '02_demon_walk'), seq(DS + '03_demon_cleave')
sets.append(('KM_KIT', build('kilnMother', _a('km', flip(_di), flip(_dc), flip(_dw), 8, 10),
    [(lambda h, s, v: (h >= 340 or h <= 40) and s > 0.35 and v < 0.85, '#7a3b26', 0.95)], k=1.0)))
# Dowager Bellows (Foundry): Clembod's Bringer of Death, a hooded, long-armed thing with a sickle whose swing throws a
# grey wake (it reads as her steam). Soaked: robe -> verdigris, pale limbs -> wet clay, the red eye -> ember. Faces left.
BD = 'bringer-of-death-free/x/Bringer-Of-Death/Individual Sprite/'
_bi, _bw, _ba = flip(seq(BD + 'Idle')), flip(seq(BD + 'Walk')), flip(seq(BD + 'Attack'))
sets.append(('MAELRA_KIT', build('maelra', _a('ma', _bi, _ba, _bw, 3, 5),
    [(redish(0.4, 0.3), EMBER, 1.1), (hue(250, 330, 0.1, 0.5), CLAYM, 1.05), (hue(250, 330, 0.1, 0.0), VERD, 1.15)], k=1.55)))
# The Glass Heir (Glarewell): LuizMelo's Evil Wizard 2, a cloaked caster whose spell rears up as a great shadow. Gold trim
# -> polished brass, the shadow -> lens violet, its red eyes -> white-hot (the Glare).
_wi, _wr, _wa = strip(EW2 + 'Idle.png', 250), strip(EW2 + 'Run.png', 250), strip(EW2 + 'Attack1.png', 250)
sets.append(('HEIR_KIT', build('lensmother', _a('gh', _wi, _wa, _wr, 2, 4),
    [(redish(0.4, 0.3), '#ffe2a0', 1.2), (hue(20, 60, 0.3, 0.2), BRASS, 1.1), (hue(250, 330, 0.15, 0.0), LENS, 1.45)], k=1.0)))
# The Banked Queen (Coldmarrow): chierit's Boss: Frost Guardian (free version), a hulking giant crusted in ice with a
# face in its chest. She banked her fire and woke cold: the ice stays, pulled to the Coldmarrow's frost and steel; its
# leathers -> whetstone, the reds -> banked coal. Faces left. Blow: the long punch at full reach.
_fi, _fw, _fa = flip(seq(FG + 'idle')), flip(seq(FG + 'walk')), flip(seq(FG + '1_atk'))
sets.append(('QUEEN_KIT', build('nhevra', _a('bq', _fi, _fa, _fw, 5, 8),
    [(redish(0.35, 0.2), COAL, 1.2), (hue(170, 250, 0.15, 0.62), FROST, 1.05), (hue(170, 250, 0.15, 0.0), STEEL, 1.2), (hue(0, 50, 0.1, 0.0), WHET, 1.0)], k=0.98, colours=40)))
# Aunt Ebb (Wrackline): chierit's FREE Cthulu, the winged sea thing with a tentacled face; its green swipe is the drain's
# pull. The water floor is teal, so her near-black body is lifted to warm clay, her green wings go slate with amber where
# they glowed, and the violet shading goes dark clay.
_ci, _cw, _ca = seq(CT + 'idle'), seq(CT + 'walk'), seq(CT + '2atk')
sets.append(('EBB_KIT', build('hessa', _a('eb', _ci, _ca, _cw, 1, 4),
    [(hue(70, 160, 0.3, 0.7), AMBER, 1.1), (hue(70, 160, 0.1, 0.0), SLATE, 1.15), (hue(160, 225, 0.3, 0.0), CLAY0, 2.6), (lambda h, s, v: True, CLAYD, 1.4)], k=1.5)))
# The Iron Uncle (Hammerdeep, group): chierit's Boss: Minotaur (free version), a great axe-man in wraps. The Court's clay
# in stolen Wick iron: hide -> clay, hair -> whetstone, the axe's red haft bands -> iron, the plum breeches -> steel blue.
_mi, _mw, _ma = seq(MI + 'idle'), seq(MI + 'walk'), seq(MI + 'atk_1')
sets.append(('UNCLE_KIT', build('ondrel', _a('un', _mi, _ma, _mw, 2, 13),
    [(hue(0, 20, 0.65, 0.3), '#646c76', 1.0), (hue(25, 45, 0.4, 0.95), WHET, 1.0), (hue(285, 350, 0.4, 0.0), STEEL, 1.6), (hue(0, 45, 0.15, 0.0), CLAY0, 1.15)], k=1.0, colours=40)))

ts = ['// Generated by tools/kit/kitbosses.py, do not edit. Free boss sprites by chierit (CC-BY 4.0), LuizMelo (CC0) and',
      '// Clembod (docs/art/credits.md), recoloured. Same encoding as kitsprites.ts.',
      "import type { KitSet } from './kit';"]
sheet = []
for var, (name, W, H, pal, out) in sets:
    ts.append('export const %s: KitSet = %s;' % (var, json.dumps({'w': W, 'h': H, 'pal': pal, 'frames': {k: v[0] for k, v in out.items()}})))
    sheet.append((var, out)); print(var, W, H, len(pal), len(out))
open(sys.argv[2], 'w').write('\n'.join(ts) + '\n')
rows = [[out[k][1] for k in ('0', '1', '2', '3', 'wind', 'atk')] for var, out in sheet]
S = 2; Wc = max(sum(c.getbbox()[2] - c.getbbox()[0] + 12 for c in r) for r in rows) * S + 20
Hc = sum(max(c.height for c in r) * S + 10 for r in rows) + 10
cv = Image.new('RGB', (Wc, Hc), (58, 46, 40)); y = 10
for r in rows:
    x = 10
    for c in r:
        b = c.getbbox(); c = c.crop((b[0], 0, b[2], c.height)); c2 = c.resize((c.width * S, c.height * S), Image.NEAREST); cv.paste(c2, (x, y), c2); x += c2.width + 12 * S
    y += max(c.height for c in r) * S + 10
cv.save(sys.argv[3])
