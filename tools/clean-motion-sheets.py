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
#   どちらも可逆圧縮（lossless）の WebP で上書きする。処理した画素数を表示する
#   これまでに使ったもの：修正版 8 体の defringe、ヴォイド・ゼロの pockets（--min 60）
# =============================================================
import os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DIR = os.path.join(ROOT, 'assets', 'battle', 'animations')
ACTS = ['idle', 'walk', 'run', 'attack', 'combo', 'cast', 'dodge', 'dash', 'ult', 'hurt', 'death', 'victory']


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


def pockets_frame(fr, big):
    mn = fr[:, :, :3].astype(int).min(2)
    op = fr[:, :, 3] > 0
    rm = np.zeros(mn.shape, bool)
    for pts in components(op & (fr[:, :, 3] > 200) & (mn >= 244)):
        if len(pts) >= big:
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


def run(mode, cid, big, dry):
    total = {}
    for act in ACTS:
        p = os.path.join(DIR, f'{cid}_{act}.webp')
        if not os.path.exists(p):
            continue
        im = np.array(Image.open(p).convert('RGBA'))
        n = 0
        for f in range(im.shape[1] // 128):
            fr = im[:, f * 128:(f + 1) * 128]
            n += defringe_frame(fr) if mode == 'defringe' else pockets_frame(fr, big)
        total[act] = n
        if n and not dry:
            Image.fromarray(im).save(p, lossless=True, quality=100, method=6)
    print(cid, mode, sum(total.values()), total)


if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] not in ('defringe', 'pockets'):
        print(__doc__ or 'usage: clean-motion-sheets.py defringe|pockets {キャラID}[,...] [--min N] [--dry]')
        sys.exit(1)
    big = int(sys.argv[sys.argv.index('--min') + 1]) if '--min' in sys.argv else 60
    for cid in sys.argv[2].split(','):
        run(sys.argv[1], cid, big, '--dry' in sys.argv)
