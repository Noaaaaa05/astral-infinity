# =============================================================
# プレイテストで撮った正式アニメーションのコマ → 確認用 GIF（docs/playtest/{名前}/）
#   python3 tools/make-motion-gif.py              … リオ（lio-motion）
#   python3 tools/make-motion-gif.py mina-motion  … ミナ
#   入力：tests/e2e/out/{名前}/_frames（node tests/playtest/{名前}.mjs --capture）
#         tests/e2e/out/{名前}/_frames_before（同 --capture --before：以前の 1 枚絵＋仮アニメ）
#   GIF はゲーム内の時間で再生（必殺技・クリア時のスローモーションは詰めて表示）。
# =============================================================
import glob
import json
import os
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
KIND = sys.argv[1] if len(sys.argv) > 1 else 'lio-motion'
SRC = os.path.join(ROOT, 'tests/e2e/out', KIND)
OUT = os.path.join(ROOT, 'docs/playtest', KIND)
STEP = 0.04  # GIF の 1 コマ（秒）
fonts = glob.glob('/usr/share/fonts/**/*DejaVuSans-Bold.ttf', recursive=True)
font = ImageFont.truetype(fonts[0], 11) if fonts else ImageFont.load_default()
NAMES = {'01-idle': 'idle', '02-run-right': 'run right', '03-run-left': 'run left', '04-run-diagonal': 'run diagonal', '05-walk': 'walk',
         '06-attack': 'attack', '07-combo': 'combo', '08-dodge': 'dodge', '09-dash': 'dash', '10-ult': 'ult', '11-hurt': 'hurt',
         '12-switch': 'switching', '13-victory': 'victory', '14-death': 'death'}
if KIND == 'mina-motion':
    NAMES = {'01-idle': 'idle', '02-run-right': 'run right', '03-run-left': 'run left', '04-run-diagonal': 'run diagonal', '05-walk': 'walk',
             '06-attack': 'attack (bolt)', '07-attack-moving': 'shoot while running', '08-combo': 'combo (3 bolts)', '09-cast': 'cast (lightning)',
             '10-dodge': 'dodge', '11-dash': 'dash', '12-ult': 'ult (meteor)', '13-hurt': 'hurt', '14-switch': 'switching',
             '15-victory': 'victory', '16-death': 'death'}
    COMPARE = ['02-run-right', '06-attack', '08-combo', '12-ult', '13-hurt', '16-death']
else:
    COMPARE = ['02-run-right', '06-attack', '08-dodge', '10-ult', '11-hurt', '14-death']


def load(base, scene):
    d = os.path.join(base, scene)
    if not os.path.isdir(d):
        return None
    t = json.load(open(os.path.join(d, 'times.json')))
    fs = sorted(f for f in os.listdir(d) if f.endswith('.png'))
    n = min(len(fs), len(t))
    ims = []
    for f in fs[:n]:
        im = Image.open(os.path.join(d, f)).convert('RGB')
        w, h = im.size
        im = im.crop((int(w * 0.2), int(h * 0.22), int(w * 0.8), int(h * 0.99)))  # 主人公の周り
        ims.append(im.resize((int(im.size[0] * 0.55), int(im.size[1] * 0.55)), Image.LANCZOS))
    return ims, t[:n]


def resample(ims, t):
    out, k, T = [], 0, t[0]
    while T <= t[-1] + 1e-9:
        while k + 1 < len(t) and t[k + 1] <= T:
            k += 1
        out.append(ims[k])
        T += STEP
    return out


def label(im, text):
    im = im.copy()
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, im.size[0], 14), fill=(0, 0, 0))
    d.text((3, 1), text, fill=(255, 220, 120), font=font)
    return im


def save(frames, path):
    pal = [f.quantize(colors=64, method=Image.Quantize.MEDIANCUT) for f in frames]
    pal[0].save(path, save_all=True, append_images=pal[1:], duration=int(STEP * 1000), loop=0, optimize=True)


os.makedirs(OUT, exist_ok=True)
total = 0
for sc in sorted(os.path.basename(p) for p in glob.glob(os.path.join(SRC, '_frames', '[0-9]*'))):
    a = load(os.path.join(SRC, '_frames'), sc)
    fr = [label(f, NAMES.get(sc, sc)) for f in resample(*a)]
    save(fr, os.path.join(OUT, sc + '.gif'))
    total += os.path.getsize(os.path.join(OUT, sc + '.gif'))
    b = load(os.path.join(SRC, '_frames_before'), sc) if sc in COMPARE else None
    if b:
        bf = [label(f, 'BEFORE') for f in resample(*b)]
        af = [label(f, 'AFTER ' + NAMES.get(sc, sc)) for f in resample(*a)]
        W, H = af[0].size
        if W > 150:  # 広く撮った場面（必殺技）は比較用だけ小さくして容量を抑える
            W, H = int(W * 0.72), int(H * 0.72)
            af = [f.resize((W, H), Image.LANCZOS) for f in af]
        comp = []
        for i in range(max(len(bf), len(af))):
            o = Image.new('RGB', (W * 2 + 3, H), (0, 0, 0))
            o.paste(bf[min(i, len(bf) - 1)].resize((W, H)), (0, 0))
            o.paste(af[min(i, len(af) - 1)], (W + 3, 0))
            comp.append(o)
        save(comp, os.path.join(OUT, 'compare-' + sc + '.gif'))
        total += os.path.getsize(os.path.join(OUT, 'compare-' + sc + '.gif'))
    print(sc, len(fr), 'コマ')
print('合計 %.1f MB' % (total / 1e6))
