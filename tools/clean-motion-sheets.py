#!/usr/bin/env python3
# =============================================================
# 戦闘モーションのシート（assets/battle/animations/{キャラID}_{動作}.webp）の後処理（見た目のみ。コマ数・大きさ・基準点は変えない）
#   python3 tools/clean-motion-sheets.py defringe {キャラID}[,{キャラID}...] [--dry]
#       透過の白フチ：透明に接する輪郭の画素のうち、白っぽい（RGB すべて > 200）のに、内側（5×5 の範囲の輪郭でない画素）が
#       はっきり暗い（明るさの差 90 以上）ものだけ、内側の平均の色にする（不透明度はそのまま）。
#       銀色の刃・白い髪・白い翼のように内側も明るい部分は変えない
#   python3 tools/clean-motion-sheets.py pockets {キャラID} [--min 60] [--dry]
#       囲まれた背景残り：真っ白（RGB すべて >= 244）で平らな塊のうち、--min 画素以上のものと、その周り 2px の明るい
#       なじみ（RGB すべて >= 215）を透明にする（光輪の輪の内側など、透過が届かなかった白い背景）。
#       白い髪のハイライトなども同じ条件に当てはまることがあるので、必ずコマを見て確かめてから使う（小さくしすぎない）
#       --core 230 で「真っ白」の基準を下げる（少し灰色がかった背景残り。初期値 244）
#       --ymin 92 で、塊の中心がコマの上から 92px より下にあるものだけにする（足のあいだの背景残りだけを消すとき）
#   python3 tools/clean-motion-sheets.py fill {ID} [--min 4] [--dark 1.0] [--dry]
#       体に空いた穴：不透明な画素に囲まれた透明な部分（外につながっていない）のうち --min 画素以上を、
#       周りの色で外側から順に埋める（不透明にする）。--dark で埋めた色を暗くする（口の中など）。
#       弓と弦のあいだ・翼と体のあいだのように本当に透けている隙間も同じ条件なので、--only で動作・コマを絞って使う
#       --light で周りの明るい色だけを使う（白い毛並み・光の中心が背景と一緒に抜けた穴。暗い輪郭線の色を混ぜない）
#       --fur で、そのコマの明るい毛の色（RGB すべて 190 以上の平均）と半々に混ぜる（白い毛並みの穴）
#   共通の指定：
#       --kind monster   通常モンスターのシート（assets/battle/monster_animations/{素材 ID}_{動作}.webp）。省略時はキャラ
#       --only idle:0,1;cast:3   処理する動作とコマ（省略時はすべて。コマを省くと動作のすべてのコマ）
#   どれも可逆圧縮（lossless）の WebP で上書きする。処理した画素数を表示する
#   これまでに使ったもの：修正版 8 体の defringe、ヴォイド・ゼロの pockets（--min 60）、
#   通常モンスター 16 体の defringe・pockets・fill（docs/ASSET_STATUS.md）
# =============================================================
import os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DIRS = {'char': os.path.join(ROOT, 'assets', 'battle', 'animations'),
        'monster': os.path.join(ROOT, 'assets', 'battle', 'monster_animations')}
ACTSETS = {'char': ['idle', 'walk', 'run', 'attack', 'combo', 'cast', 'dodge', 'dash', 'ult', 'hurt', 'death', 'victory'],
           'monster': ['idle', 'move', 'run', 'attack', 'special', 'cast', 'hurt', 'death', 'spawn', 'despawn', 'unique_a', 'unique_b']}


def components(mask):
    H, W = mask.shape
    lab = np.zeros((H, W), int)
    k, out = 0, []
    for y in range(H):
        for x in range(W):
            if mask[y, x] and not lab[y, x]:
                k += 1
                st, pts = [(y, x)], []
                lab[y, x] = k
                while st:
                    cy, cx = st.pop()
                    pts.append((cy, cx))
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not lab[ny, nx]:
                            lab[ny, nx] = k
                            st.append((ny, nx))
                out.append(pts)
    return out


def defringe_frame(fr):
    rgb = fr[:, :, :3].astype(int)
    al = fr[:, :, 3] > 40
    pad = np.pad(al, 1)
    inner = al & pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:]
    edge = al & ~inner
    lum = rgb.mean(2)
    white = edge & (rgb[:, :, 0] > 200) & (rgb[:, :, 1] > 200) & (rgb[:, :, 2] > 200)
    H, W = al.shape
    n = 0
    for y, x in zip(*np.where(white)):
        y0, y1, x0, x1 = max(0, y - 2), min(H, y + 3), max(0, x - 2), min(W, x + 3)
        m = inner[y0:y1, x0:x1]
        if m.sum() < 3:
            continue
        c = rgb[y0:y1, x0:x1][m]
        if lum[y, x] - c.mean() < 90:
            continue
        fr[y, x, :3] = c.mean(0).round().astype(np.uint8)
        n += 1
    return n


def pockets_frame(fr, big, core=244, ymin=0):
    mn = fr[:, :, :3].astype(int).min(2)
    op = fr[:, :, 3] > 0
    rm = np.zeros(mn.shape, bool)
    for pts in components(op & (fr[:, :, 3] > 200) & (mn >= core)):
        if len(pts) >= big and sum(y for y, _ in pts) / len(pts) >= ymin:
            for y, x in pts:
                rm[y, x] = True
    if not rm.any():
        return 0
    light = op & (mn >= 215)
    for _ in range(2):
        g = rm.copy()
        g[1:, :] |= rm[:-1, :]; g[:-1, :] |= rm[1:, :]; g[:, 1:] |= rm[:, :-1]; g[:, :-1] |= rm[:, 1:]
        rm = rm | (g & light)
    fr[rm] = 0
    return int(rm.sum())


def fill_frame(fr, big, dark, light=False, fur=False):
    """囲まれた透明な穴（外につながっていない、--min 画素以上）を周りの色で埋める"""
    H, W = fr.shape[:2]
    op = fr[:, :, 3] > 20
    tr = ~op
    # 外（コマの縁）につながる透明部分
    outside = np.zeros((H, W), bool)
    st = [(y, x) for y in range(H) for x in (0, W - 1) if tr[y, x]] + [(y, x) for x in range(W) for y in (0, H - 1) if tr[y, x]]
    for y, x in st:
        outside[y, x] = True
    while st:
        cy, cx = st.pop()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < H and 0 <= nx < W and tr[ny, nx] and not outside[ny, nx]:
                outside[ny, nx] = True
                st.append((ny, nx))
    hole = np.zeros((H, W), bool)
    for pts in components(tr & ~outside):
        if len(pts) >= big:
            for y, x in pts:
                hole[y, x] = True
    if not hole.any():
        return 0
    n = int(hole.sum())
    rgb = fr[:, :, :3].astype(float)
    have = op.copy()
    todo = hole.copy()
    while todo.any():
        nxt = []
        for y, x in zip(*np.where(todo)):
            y0, y1, x0, x1 = max(0, y - 1), min(H, y + 2), max(0, x - 1), min(W, x + 2)
            m = have[y0:y1, x0:x1]
            if m.any():
                c = rgb[y0:y1, x0:x1][m]
                if light:  # 明るい色だけで埋める（白い毛並み・光の中心。暗い輪郭線の色を混ぜない）
                    lum = c.mean(1)
                    c = c[lum >= lum.max() - 40]
                nxt.append((y, x, c.mean(0)))
        if not nxt:
            break
        for y, x, c in nxt:
            rgb[y, x] = c
            have[y, x] = True
            todo[y, x] = False
    if fur:  # 抜けたのが白い毛並みのとき：そのコマの明るい毛の色（RGB すべて 190 以上の平均）と半々に混ぜる
        base = fr[:, :, :3][op & (fr[:, :, :3].min(2) >= 190)]
        if len(base):
            rgb[hole] = rgb[hole] * 0.5 + base.mean(0) * 0.5
    fr[hole, :3] = np.clip(rgb[hole] * dark, 0, 255).round().astype(np.uint8)
    fr[hole, 3] = 255
    return n


def parse_only(spec):
    """'idle:0,1;cast:3;run' → {'idle': {0, 1}, 'cast': {3}, 'run': None}"""
    if not spec:
        return None
    out = {}
    for part in spec.split(';'):
        if ':' in part:
            a, fs = part.split(':')
            out[a] = {int(v) for v in fs.split(',')}
        else:
            out[part] = None
    return out


def run(mode, cid, big, dry, kind='char', only=None, dark=1.0, core=244, light=False, fur=False, ymin=0):
    total = {}
    for act in ACTSETS[kind]:
        if only is not None and act not in only:
            continue
        p = os.path.join(DIRS[kind], f'{cid}_{act}.webp')
        if not os.path.exists(p):
            continue
        im = np.array(Image.open(p).convert('RGBA'))
        n = 0
        for f in range(im.shape[1] // 128):
            if only is not None and only[act] is not None and f not in only[act]:
                continue
            fr = im[:, f * 128:(f + 1) * 128]
            if mode == 'defringe':
                n += defringe_frame(fr)
            elif mode == 'pockets':
                n += pockets_frame(fr, big, core, ymin)
            else:
                n += fill_frame(fr, big, dark, light, fur)
        total[act] = n
        if n and not dry:
            Image.fromarray(im).save(p, lossless=True, quality=100, method=6)
    print(cid, mode, sum(total.values()), total)


if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] not in ('defringe', 'pockets', 'fill'):
        print(__doc__ or 'usage: clean-motion-sheets.py defringe|pockets|fill {ID}[,...] [--kind char|monster] [--only act:f,f;act] [--min N] [--dark K] [--dry]')
        sys.exit(1)
    arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
    mode = sys.argv[1]
    big = int(arg('--min', 60 if mode == 'pockets' else 4))
    for cid in sys.argv[2].split(','):
        run(mode, cid, big, '--dry' in sys.argv, arg('--kind', 'char'), parse_only(arg('--only', None)), float(arg('--dark', 1.0)), int(arg('--core', 244)), '--light' in sys.argv, '--fur' in sys.argv, int(arg('--ymin', 0)))
