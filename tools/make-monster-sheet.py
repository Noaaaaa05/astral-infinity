# =============================================================
# 通常モンスター16体のモーション確認シート（docs/playtest/monster-motion/）
#   python3 tools/make-monster-sheet.py
#   入力 1：assets/battle/monster_animations/*.webp と *.motion.json（素材そのもの・全コマ）
#   入力 2：tests/e2e/out/monster-motion/60/{ゲームID}/*.png（node tests/playtest/monster-motion.mjs --shots の戦闘画面）
#   出力：docs/playtest/monster-motion/frames-{ゲームID}.webp … 素材の全 12 動作・全コマ（市松模様の上。白フチ・破片の確認用）
#         docs/playtest/monster-motion/battle-{ゲームID}.webp … 戦闘画面での各場面（待機・移動・攻撃が当たるコマ・被弾・死亡 など）
#         docs/playtest/monster-motion/overview-frames.webp … 16 体 × 12 動作の代表コマ（真ん中のコマ）
#         docs/playtest/monster-motion/overview-battle.webp … 16 体 × 戦闘場面
# =============================================================
import glob
import json
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ANIM = os.path.join(ROOT, 'assets/battle/monster_animations')
SHOT = os.path.join(ROOT, 'tests/e2e/out/monster-motion/60')
OUT = os.path.join(ROOT, 'docs/playtest/monster-motion')
fonts = glob.glob('/usr/share/fonts/**/*DejaVuSans-Bold.ttf', recursive=True)
font = ImageFont.truetype(fonts[0], 11) if fonts else ImageFont.load_default()
big = ImageFont.truetype(fonts[0], 15) if fonts else ImageFont.load_default()
ACTS = ['idle', 'move', 'run', 'attack', 'special', 'cast', 'hurt', 'death', 'spawn', 'despawn', 'unique_a', 'unique_b']
# 正式 ID ⇔ 素材（js/data/monsterMotions.js と同じ。ENEMIES の並び）
MAP = [('slime', 'n_green_slime'), ('bat', 'n_devil_bat'), ('goblin', 'n_goblin_clubber'), ('mushroom', 'n_poison_mushroom'),
       ('boar', 'n_wild_boar'), ('archer', 'n_skeleton_archer'), ('wisp', 'n_ghost'), ('treant', 'n_treant'),
       ('bomber', 'n_magma_beetle'), ('caster', 'n_goblin_mage'), ('jelly', 'n_thunder_jelly'), ('slimelet', 'n_ice_slime'),
       ('wolf', 'n_frost_wolf'), ('goldgob', 'n_treasure_goblin'), ('minislime', 'n_golden_slime'), ('thornbat', 'n_demon_bat')]
# 戦闘画面の場面（あるものだけ並べる）
SCENES = [('idle', 'idle'), ('move-right', 'move →'), ('move-left', 'move ←'), ('run', 'run'), ('strike', 'hit frame'),
          ('elite-strike', 'elite hit'), ('shot', 'shot frame'), ('elite-shot', 'elite shot'), ('charge-aim', 'charge aim'),
          ('charge-dash', 'dash'), ('fuse', 'fuse'), ('escape', 'escape'), ('attack', 'attack'), ('special', 'special'),
          ('cast', 'cast'), ('hurt', 'hurt'), ('spawn', 'spawn'), ('unique_a', 'unique_a'), ('unique_b', 'unique_b'),
          ('death', 'death'), ('despawn', 'despawn')]
OV_SCENES = ['idle', 'move-right', 'move-left', 'strike', 'shot', 'hurt', 'spawn', 'death', 'despawn']
CELL = 128
SC = 130  # 戦闘場面 1 つの大きさ


def checker(w, h, s=8):
    im = Image.new('RGB', (w, h), (58, 60, 72))
    d = ImageDraw.Draw(im)
    for y in range(0, h, s):
        for x in range(0, w, s):
            if (x // s + y // s) % 2:
                d.rectangle([x, y, x + s - 1, y + s - 1], fill=(84, 86, 100))
    return im


BG = checker(CELL, CELL)


def frames(src, act):
    im = Image.open(os.path.join(ANIM, f'{src}_{act}.webp')).convert('RGBA')
    n = json.load(open(os.path.join(ANIM, f'{src}.motion.json')))['actions'][act]['frame_count']
    return [im.crop((i * CELL, 0, (i + 1) * CELL, CELL)) for i in range(n)]


def on_bg(fr):
    c = BG.copy()
    c.paste(fr, (0, 0), fr)
    d = ImageDraw.Draw(c)
    d.line([(0, 116), (CELL, 116)], fill=(255, 120, 120), width=1)  # 足元の基準線（ax,ay = 64,116）
    return c


def shot(gid, key, label):
    c = Image.new('RGB', (SC, SC + 14), (18, 20, 32))
    p = os.path.join(SHOT, gid, key + '.png')
    if os.path.exists(p):
        im = Image.open(p).convert('RGB')
        im.thumbnail((SC, SC), Image.LANCZOS)
        c.paste(im, ((SC - im.width) // 2, 14 + (SC - im.height) // 2))
    else:
        ImageDraw.Draw(c).text((8, 64), '-', fill=(90, 90, 110), font=font)
    ImageDraw.Draw(c).text((3, 1), label, fill=(230, 230, 240), font=font)
    return c


def main():
    os.makedirs(OUT, exist_ok=True)
    # ---- 素材の全コマ ----
    for gid, src in MAP:
        rows = [(act, frames(src, act)) for act in ACTS]
        cols = max(len(f) for _, f in rows)
        sheet = Image.new('RGB', (90 + cols * CELL, 26 + len(rows) * (CELL + 2)), (10, 12, 22))
        d = ImageDraw.Draw(sheet)
        d.text((6, 5), f'{gid}  ({src})  128px / frame, red line = foot anchor y116', fill=(255, 220, 120), font=big)
        for r, (act, fr) in enumerate(rows):
            y = 26 + r * (CELL + 2)
            d.text((6, y + 56), f'{act}\n{len(fr)}f', fill=(230, 230, 240), font=font)
            for i, f in enumerate(fr):
                sheet.paste(on_bg(f), (90 + i * CELL, y))
        sheet.save(os.path.join(OUT, f'frames-{gid}.webp'), quality=82, method=6)
    # ---- 一覧（素材）：真ん中のコマ ----
    sheet = Image.new('RGB', (90 + len(ACTS) * CELL, 22 + len(MAP) * (CELL + 2)), (10, 12, 22))
    d = ImageDraw.Draw(sheet)
    for c, act in enumerate(ACTS):
        d.text((90 + c * CELL + 4, 5), act, fill=(255, 220, 120), font=font)
    for r, (gid, src) in enumerate(MAP):
        y = 22 + r * (CELL + 2)
        d.text((6, y + 58), gid, fill=(230, 230, 240), font=font)
        for c, act in enumerate(ACTS):
            fr = frames(src, act)
            sheet.paste(on_bg(fr[len(fr) // 2]), (90 + c * CELL, y))
    sheet.save(os.path.join(OUT, 'overview-frames.webp'), quality=80, method=6)
    # ---- 戦闘画面 ----
    if not os.path.isdir(SHOT):
        print('戦闘画面の画像がありません（node tests/playtest/monster-motion.mjs --shots）')
        return
    for gid, src in MAP:
        keys = [(k, l) for k, l in SCENES if os.path.exists(os.path.join(SHOT, gid, k + '.png'))]
        cols = 7
        rows = (len(keys) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * SC, 24 + rows * (SC + 14)), (10, 12, 22))
        ImageDraw.Draw(sheet).text((6, 4), f'{gid}  ({src})  in battle', fill=(255, 220, 120), font=big)
        for i, (k, l) in enumerate(keys):
            sheet.paste(shot(gid, k, l), ((i % cols) * SC, 24 + (i // cols) * (SC + 14)))
        sheet.save(os.path.join(OUT, f'battle-{gid}.webp'), quality=84, method=6)
    sheet = Image.new('RGB', (90 + len(OV_SCENES) * SC, len(MAP) * (SC + 14)), (10, 12, 22))
    d = ImageDraw.Draw(sheet)
    for r, (gid, src) in enumerate(MAP):
        d.text((6, r * (SC + 14) + 64), gid, fill=(255, 220, 120), font=font)
        for c, k in enumerate(OV_SCENES):
            key = k
            if k == 'strike' and not os.path.exists(os.path.join(SHOT, gid, 'strike.png')):
                key = next((x for x in ('fuse', 'charge-dash', 'escape', 'attack') if os.path.exists(os.path.join(SHOT, gid, x + '.png'))), k)
            if k == 'shot' and not os.path.exists(os.path.join(SHOT, gid, 'shot.png')):
                key = 'elite-strike' if os.path.exists(os.path.join(SHOT, gid, 'elite-strike.png')) else 'attack'
            sheet.paste(shot(gid, key, dict(SCENES).get(key, key)), (90 + c * SC, r * (SC + 14)))
    sheet.save(os.path.join(OUT, 'overview-battle.webp'), quality=82, method=6)
    print('ok', OUT)


if __name__ == '__main__':
    main()
