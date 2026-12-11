# =============================================================
# 全キャラのモーション確認シート（docs/playtest/all-motion/）
#   python3 tools/make-motion-sheet.py
#   入力：tests/e2e/out/all-motion/60/{キャラID}/NN-{動作}.png（node tests/playtest/all-motion.mjs --shots）
#   出力：docs/playtest/all-motion/{キャラID}.webp … 1 キャラ 13 場面（戦闘画面から主人公のまわりを切り出し）
#         docs/playtest/all-motion/overview-{1,2,3}.webp … 7 キャラずつ、待機・右へ走る・左へ走る・攻撃・必殺技・被弾・死亡
# =============================================================
import glob
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.path.join(ROOT, 'tests/e2e/out/all-motion/60')
OUT = os.path.join(ROOT, 'docs/playtest/all-motion')
fonts = glob.glob('/usr/share/fonts/**/*DejaVuSans-Bold.ttf', recursive=True)
font = ImageFont.truetype(fonts[0], 12) if fonts else ImageFont.load_default()
big = ImageFont.truetype(fonts[0], 15) if fonts else ImageFont.load_default()
NAMES = {'01-idle': 'idle', '02-run-right': 'run right', '03-run-left': 'run left', '04-walk': 'walk', '05-attack': 'attack (hit)',
         '06-combo': 'combo (hit)', '07-cast': 'cast', '08-dodge': 'dodge', '09-dash': 'dash', '10-ult': 'ult', '11-hurt': 'hurt',
         '12-victory': 'victory', '13-death': 'death'}
OVERVIEW = ['01-idle', '02-run-right', '03-run-left', '05-attack', '10-ult', '11-hurt', '13-death']
CELL = 150  # 1 場面の大きさ（px）


def cell(path, label):
    c = Image.new('RGB', (CELL, CELL + 16), (18, 20, 32))
    if os.path.exists(path):
        im = Image.open(path).convert('RGB')
        im.thumbnail((CELL, CELL), Image.LANCZOS)
        c.paste(im, ((CELL - im.width) // 2, 16 + (CELL - im.height) // 2))
    ImageDraw.Draw(c).text((4, 1), label, fill=(230, 230, 240), font=font)
    return c


def main():
    os.makedirs(OUT, exist_ok=True)
    ids = sorted(d for d in os.listdir(SRC) if os.path.isdir(os.path.join(SRC, d)))
    order = ['n_', 'r_', 'sr_', 'ssr_', 'ur_', 'gr_']
    ids.sort(key=lambda i: (next(k for k, p in enumerate(order) if i.startswith(p)), i))
    # キャラごと：7 + 6 の 2 段
    for cid in ids:
        keys = list(NAMES)
        cols = 7
        rows = (len(keys) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * CELL, 24 + rows * (CELL + 16)), (10, 12, 22))
        ImageDraw.Draw(sheet).text((6, 4), cid, fill=(255, 220, 120), font=big)
        for i, k in enumerate(keys):
            sheet.paste(cell(os.path.join(SRC, cid, k + '.png'), NAMES[k]), ((i % cols) * CELL, 24 + (i // cols) * (CELL + 16)))
        sheet.save(os.path.join(OUT, cid + '.webp'), quality=84, method=6)
    # 一覧：7 キャラずつ
    for g in range(0, len(ids), 7):
        part = ids[g:g + 7]
        sheet = Image.new('RGB', (110 + len(OVERVIEW) * CELL, len(part) * (CELL + 16)), (10, 12, 22))
        d = ImageDraw.Draw(sheet)
        for r, cid in enumerate(part):
            d.text((6, r * (CELL + 16) + 70), cid, fill=(255, 220, 120), font=font)
            for c, k in enumerate(OVERVIEW):
                sheet.paste(cell(os.path.join(SRC, cid, k + '.png'), NAMES[k]), (110 + c * CELL, r * (CELL + 16)))
        sheet.save(os.path.join(OUT, 'overview-%d.webp' % (g // 7 + 1)), quality=84, method=6)
    print('%d キャラ → %s' % (len(ids), os.path.relpath(OUT, ROOT)))


main()
