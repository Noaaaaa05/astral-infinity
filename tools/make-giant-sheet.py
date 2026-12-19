# =============================================================
# 巨大ボス 16 体（神域討伐）の確認シート（docs/playtest/giant-motion/）
#   python3 tools/make-giant-sheet.py
#   入力 1：assets/battle/boss_animations/*.webp と *.motion.json（素材そのもの）
#   入力 2：tests/e2e/out/giant-motion/60/*.png（node tests/playtest/giant-motion.mjs --shots の戦闘画面）
#   出力：docs/playtest/giant-motion/battle-{boss_id}.webp … 1 体の戦闘場面（戦闘の流れの順：WARNING・登場・第一形態の攻撃・第二形態・その攻撃・怒り・必殺技・討伐）
#         docs/playtest/giant-motion/overview-battle.webp … 16 体 × 代表の場面
#         docs/playtest/giant-motion/overview-frames.webp … 16 体 × 15 動作の真ん中のコマ（素材そのもの）
# =============================================================
import glob
import json
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ANIM = os.path.join(ROOT, 'assets/battle/boss_animations')
SHOT = os.path.join(ROOT, 'tests/e2e/out/giant-motion/60')
OUT = os.path.join(ROOT, 'docs/playtest/giant-motion')
fonts = glob.glob('/usr/share/fonts/**/*DejaVuSans-Bold.ttf', recursive=True)
font = ImageFont.truetype(fonts[0], 11) if fonts else ImageFont.load_default()
big = ImageFont.truetype(fonts[0], 15) if fonts else ImageFont.load_default()
IDS = ['fire_dragon', 'ice_dragon', 'gold_dragon', 'sea_god', 'hydra', 'ancient_golem', 'undead_king', 'fallen_angel',
       'inferno_king', 'time_lord', 'leviathan', 'astral_dragon', 'void_god', 'lava_titan', 'cosmic_lord', 'sky_citadel']
# 素材の動作名（16 体の和集合・よく使う順。無い動作は空欄 = 代わりの動作で表示している）
ACTS = ['spawn', 'idle', 'move', 'run', 'telegraph', 'attack', 'combo', 'area', 'ranged', 'cast', 'ultimate', 'recover',
        'hurt', 'enrage', 'death', 'despawn', 'other']
SW, SH = 156, 266  # 戦闘場面 1 つ（390×664 の 0.4 倍）


def checker(w, h, s=8):
    im = Image.new('RGBA', (w, h), (200, 200, 200, 255))
    d = ImageDraw.Draw(im)
    for y in range(0, h, s):
        for x in range(0, w, s):
            if (x // s + y // s) % 2:
                d.rectangle([x, y, x + s - 1, y + s - 1], fill=(235, 235, 235, 255))
    return im


def label(d, x, y, text, f=font, fill=(255, 255, 255)):
    d.text((x + 1, y + 1), text, font=f, fill=(0, 0, 0))
    d.text((x, y), text, font=f, fill=fill)


def scenes(bid):
    """戦闘場面の画像（戦闘の流れの順：WARNING・登場・第一形態の攻撃・第二形態・その攻撃・怒り・必殺技・討伐）。
    ファイル名 {id}_{番号}{場面}.png"""
    rank = {'1warn': 1, '2intro': 2, '3atk_p1': 3, '4phase2': 4, '3atk_p2': 5, '5enrage': 6, '3atk_enr': 7, '6defeat': 8}

    def key(p):
        name = os.path.basename(p)[len(bid) + 1:-4]
        k = '_'.join(name.split('_', 2)[:2]) if name.startswith('3atk_') else name
        return (rank.get(k, 9), name)

    out = []
    for p in sorted(glob.glob(os.path.join(SHOT, bid + '_*.png')), key=key):
        name = os.path.basename(p)[len(bid) + 1:-4]
        tag = name[1:]
        if tag.startswith('atk_'):
            _, ph, aid = tag.split('_', 2)
            tag = {'p1': 'P1 ', 'p2': 'P2 ', 'enr': 'RAGE '}.get(ph, ph + ' ') + aid
        out.append((tag, p))
    return out


def battle_sheet(bid):
    sc = scenes(bid)
    if not sc:
        return None
    cols = min(8, len(sc))
    rows = (len(sc) + cols - 1) // cols
    W, H = cols * (SW + 4) + 4, rows * (SH + 20) + 30
    im = Image.new('RGB', (W, H), (18, 16, 26))
    d = ImageDraw.Draw(im)
    label(d, 6, 6, bid, big, (255, 220, 120))
    for i, (tag, p) in enumerate(sc):
        x, y = 4 + (i % cols) * (SW + 4), 30 + (i // cols) * (SH + 20)
        im.paste(Image.open(p).convert('RGB').resize((SW, SH), Image.LANCZOS), (x, y + 16))
        label(d, x + 2, y + 2, tag[:24])
    return im


def overview_battle():
    want = ['1warn', '2intro', None, '4phase2', '5enrage', None, '6defeat']
    cols = len(want)
    w, h = 104, 177
    W, H = 110 + cols * (w + 4), 22 + len(IDS) * (h + 4)
    im = Image.new('RGB', (W, H), (18, 16, 26))
    d = ImageDraw.Draw(im)
    for c, t in enumerate(['WARNING', 'intro', 'P1 attack', 'phase 2', 'enrage', 'ultimate', 'defeat']):
        label(d, 110 + c * (w + 4) + 2, 4, t)
    for r, bid in enumerate(IDS):
        y = 22 + r * (h + 4)
        label(d, 4, y + h // 2 - 6, bid)
        files = {os.path.basename(p)[len(bid) + 1:-4]: p for p in glob.glob(os.path.join(SHOT, bid + '_*.png'))}
        p1 = sorted(k for k in files if k.startswith('3atk_p1_'))
        ult = sorted(k for k in files if k.startswith('3atk_enr_'))
        for c, k in enumerate(want):
            if k is None:
                k = (p1[0] if p1 else None) if c == 2 else (ult[0] if ult else None)
            if k and k in files:
                im.paste(Image.open(files[k]).convert('RGB').resize((w, h), Image.LANCZOS), (110 + c * (w + 4), y))
    return im


def overview_frames():
    cell = 96
    W, H = 110 + len(ACTS) * (cell + 2), 22 + len(IDS) * (cell + 2)
    im = Image.new('RGB', (W, H), (18, 16, 26))
    d = ImageDraw.Draw(im)
    for c, a in enumerate(ACTS):
        label(d, 110 + c * (cell + 2) + 2, 4, a)
    for r, bid in enumerate(IDS):
        y = 22 + r * (cell + 2)
        label(d, 4, y + cell // 2 - 6, bid)
        meta = json.load(open(os.path.join(ANIM, bid + '.motion.json')))
        acts = meta['actions']
        other = [a for a in acts if a not in ACTS]  # その体だけの動作（breath・guard・roar など）は最後の列に 1 つ
        for c, a in enumerate(ACTS):
            x = 110 + c * (cell + 2)
            im.paste(checker(cell, cell).convert('RGB'), (x, y))
            if a == 'other':
                a = other[0] if other else None
            info = acts.get(a) if a else None
            if not info:
                label(d, x + 4, y + cell // 2 - 6, '-', font, (160, 160, 160))
                continue
            sheet = Image.open(os.path.join(ROOT, info['path'])).convert('RGBA')
            fw, fh = info['frame_width'], info['frame_height']
            n = max(1, sheet.width // fw)
            k = n // 2
            fr = sheet.crop((k * fw, 0, (k + 1) * fw, fh)).resize((cell, cell), Image.LANCZOS)
            bg = checker(cell, cell)
            bg.alpha_composite(fr)
            im.paste(bg.convert('RGB'), (x, y))
            label(d, x + 2, y + cell - 14, (a + ' ' if c == len(ACTS) - 1 else '') + str(n))
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    for bid in IDS:
        im = battle_sheet(bid)
        if im:
            im.save(os.path.join(OUT, 'battle-' + bid + '.webp'), 'WEBP', quality=72, method=6)
    overview_battle().save(os.path.join(OUT, 'overview-battle.webp'), 'WEBP', quality=72, method=6)
    overview_frames().save(os.path.join(OUT, 'overview-frames.webp'), 'WEBP', quality=78, method=6)
    print('ok', OUT)


if __name__ == '__main__':
    main()
