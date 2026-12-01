# Builds client/hd2d/kitsprites.ts: CC0 pixel-art sprites (credits in docs/art/credits.md), recoloured to our class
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

def scale(f, k):
    if k == 1: return f
    return f.resize((max(1, round(f.width * k)), max(1, round(f.height * k))), Image.NEAREST)

def build(name, anims, rules, k=1.0):
    frames = {key: scale(recolour(f, rules), k) for key, f in anims.items()}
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

def hero_anims(idle, run, atk, hit, death, guard=None):
    a = {}
    for i, f in enumerate(pick(idle, 4)): a['idle%d' % i] = f
    a['idle'] = idle[0]
    for i, f in enumerate(pick(run, 6)): a['walk%d' % i] = f
    at = atk; n = len(at)
    a['wind'] = at[max(0, n // 4 - 1)]; a['atk0'] = at[n // 3]; a['atk1'] = at[n // 2]; a['atk'] = at[min(n - 1, n // 2 + 1)]; a['settle'] = at[-1]
    a['hit'] = hit[0]; a['down'] = death[-1]; a['guard'] = guard or idle[0]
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

CLOTH = dict(bulwark='#4c6585', duskblade='#6e3a5e', emberwright='#c27a2c', lumen='#e8dcc0', slagbinder='#6b6b3a')
CLAY = '#a5583a'; CLAYD = '#7a3b26'; EMBER = '#ff8a2a'
HK = 'hero-knight/x/Hero Knight/Sprites/'; MH = 'martial-hero-2/x/Martial Hero 2/Sprites/'; EW = 'evil-wizard/x/Evil Wizard/Sprites/'
WP = 'wizard-pack/x/Wizard Pack/'; HU = 'huntress-2/x/Huntress 2/Sprites/Character/'; MC = 'monsters-creatures-fantasy/x/Monsters_Creatures_Fantasy/'
M2 = 'monsters-creatures-fantasy-2/x/Monsters Creatures Fantasy 2/'; FW = 'fire-worm/x/Fire Worm/Sprites/Worm/'; SW = 'skull-wolf/x/Massacre Sprite Sheet.png'

sets = []
# Heroes
sets.append(('BW_KIT', build('bw', hero_anims(strip(HK + 'Idle.png', 180), strip(HK + 'Run.png', 180), strip(HK + 'Attack1.png', 180), strip(HK + 'Take Hit.png', 180), strip(HK + 'Death.png', 180)),
    [(grey(0.25, 0.2), CLOTH['bulwark'], 1.05), (hue(330, 20, 0.3), '#c9a24a', 1.1)])))
sets.append(('DB_KIT', build('db', hero_anims(strip(MH + 'Idle.png', 200), strip(MH + 'Run.png', 200), strip(MH + 'Attack1.png', 200), strip(MH + 'Take hit.png', 200), strip(MH + 'Death.png', 200)),
    [(hue(200, 260, 0.25), CLOTH['duskblade'], 1.25)])))
sets.append(('EW_KIT', build('ew', hero_anims(strip(EW + 'Idle.png', 150), strip(EW + 'Move.png', 150), strip(EW + 'Attack.png', 150), strip(EW + 'Take Hit.png', 150), strip(EW + 'Death.png', 150)),
    [(lambda h, s, v: (h >= 340 or h <= 12) and s > 0.45 and 0.25 < v < 0.75, CLOTH['emberwright'], 1.15)])))
sets.append(('LU_KIT', build('lu', hero_anims(strip(WP + 'Idle.png', 231), strip(WP + 'Run.png', 231), strip(WP + 'Attack1.png', 231), strip(WP + 'Hit.png', 231), strip(WP + 'Death.png', 231)),
    [(hue(250, 320, 0.3), CLOTH['lumen'], 1.35), (hue(180, 200, 0.4), '#ffd27a', 1.1)], k=0.62)))
sets.append(('SB_KIT', build('sb', hero_anims(strip(HU + 'Idle.png', 100), strip(HU + 'Run.png', 100), strip(HU + 'Attack.png', 100), strip(HU + 'Get Hit.png', 100), strip(HU + 'Death.png', 100)),
    [(hue(80, 170, 0.25), CLOTH['slagbinder'], 1.1)], k=1.25)))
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

ts = ['// Generated by tools/kit/kitsprites.py, do not edit. CC0 sprites by LuizMelo and Atari Boy (docs/art/credits.md),',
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
