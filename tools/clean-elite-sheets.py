#!/usr/bin/env python3
# =============================================================
# 強敵モンスター 16 体の戦闘モーション（assets/battle/elite_animations/{素材ID}_{動作}.webp と {素材ID}.motion.json）の後処理
#   見た目だけを直す。コマ数・コマの大きさ（160×160）・基準点（anchor_px [80,148]）は変えない。
#   提供素材は非可逆 WebP（色は非可逆・透明度は可逆）。この処理は 1 回だけ行い、最後に同じ形式で保存し直す
#   （motion.json に "cleaned" を書き、2 回目以降は何もしない。劣化を重ねない）。
#
#   python3 tools/clean-elite-sheets.py all [素材ID|all] [--dry]
#       下の 3 つを順に行う（pockets は POCKETS の表に載っている素材・動作だけ）
#   python3 tools/clean-elite-sheets.py lines {素材ID|all} [--dry]
#       足元の灰色の横線（元の素材シートの枠線・地面の線）を透明にする：
#       足元近く（y ≥ 118）で、彩度がほぼ無い灰色の画素が横に 16px 以上まっすぐ続き、上下の厚みが 3px 以下のもの
#   python3 tools/clean-elite-sheets.py pockets {素材ID|all} [--dry]
#       体の内側に残った白背景（脚の間・枝の間などの、真っ白で不透明な塊）を透明にする。
#       白っぽい（RGB の最小 ≥ 214・彩度 ≤ 30・不透明。非可逆圧縮で真っ白ではない）塊のうち POCKETS で決めた大きさ以上のものと、
#       それに接する明るい画素（2px）。元の 1 枚絵（assets/battle/elites/）でその場所が透明（体のすき間）なことを確かめた素材だけ。
#       白い鎧・翼・光の素材（天使騎士・深紅の魔王の光輪・氷や光のエフェクトの動作など）は対象にしない
#   python3 tools/clean-elite-sheets.py defringe {素材ID|all} [--dry]
#       白背景から切り抜いたときの白フチ：半透明の画素は白との混ざりをほどき（C = αF + (1−α)·白 → F）、
#       ふちの不透明な画素で内側より明らかに白っぽいものは内側の色にする
#   処理した画素数を表示する。--dry は保存しない。
# =============================================================
import os, sys, json, glob
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DIR = os.path.join(ROOT, 'assets', 'battle', 'elite_animations')
S8 = np.ones((3, 3), int)

# 白背景の残り（目視と元の 1 枚絵で確認したもの）：素材ID → (最小の塊の大きさ px, 対象外の動作)
#   対象外：白い光・氷・水しぶきのエフェクトが描かれた動作（エフェクトを消さない）
POCKETS = {
    'lava_golem': (12, []),
    'ancient_treant': (14, []),
    'mechanical_golem': (14, ['spawn', 'guard', 'phase2', 'enrage', 'slam', 'run', 'cast', 'projectile', 'attack']),
    'abyss_octopus': (16, ['spawn', 'special', 'ultimate', 'despawn']),
    'hydra': (14, ['spawn', 'enrage', 'cast', 'ultimate', 'despawn']),
    'ice_golem': (40, ['spawn', 'special', 'ultimate', 'enrage', 'despawn', 'run', 'attack']),
}


def ids_of(arg):
    all_ids = sorted(os.path.basename(p)[:-len('.motion.json')] for p in glob.glob(os.path.join(DIR, '*.motion.json')))
    return all_ids if arg in (None, 'all') else [arg]


def load(mid):
    with open(os.path.join(DIR, mid + '.motion.json'), encoding='utf-8') as f:
        return json.load(f)


def frames(img, n, fw):
    return [img[:, i * fw:(i + 1) * fw] for i in range(n)]


def lines_frame(fr):
    """足元の灰色の横線を透明にする"""
    a = fr[..., 3] > 40
    g = fr[..., :3].astype(int)
    sat = g.max(2) - g.min(2)
    lum = g.mean(2)
    grey = a & (sat < 14) & (lum > 80) & (lum < 225)
    H, W = grey.shape
    mark = np.zeros_like(grey)
    for y in range(118, H):
        row = grey[y]
        x = 0
        while x < W:
            if not row[x]:
                x += 1
                continue
            x0 = x
            while x < W and row[x]:
                x += 1
            if x - x0 >= 16:
                mark[y, x0:x] = True
    if not mark.any():
        return 0
    # 厚みが 3px 以下の部分だけ（灰色の鎧・岩の塊は残す）
    lab, n = ndi.label(mark, S8)
    rm = np.zeros_like(mark)
    for i in range(1, n + 1):
        m = lab == i
        ys = np.where(m.any(1))[0]
        if ys.max() - ys.min() <= 2:
            rm |= m
    if not rm.any():
        return 0
    # 線のすぐ上下の、線と同じ灰色の薄い画素もまとめて
    grow = ndi.binary_dilation(rm, np.array([[0, 1, 0], [0, 1, 0], [0, 1, 0]]))
    rm = rm | (grow & grey & ~ndi.binary_erosion(a, iterations=2))
    fr[rm, 3] = 0
    return int(rm.sum())


def pockets_frame(fr, big):
    """体の内側に残った真っ白な塊（白背景）を透明にする"""
    g = fr[..., :3].astype(int)
    mn = g.min(2)
    op = fr[..., 3] > 200
    white = op & (mn >= 214) & (g.max(2) - mn <= 30)
    lab, n = ndi.label(white, S8)
    rm = np.zeros(white.shape, bool)
    for i in range(1, n + 1):
        m = lab == i
        if m.sum() >= big:
            rm |= m
    if not rm.any():
        return 0
    light = (fr[..., 3] > 0) & (mn >= 195) & (g.max(2) - mn <= 40)
    for _ in range(2):
        rm = rm | (ndi.binary_dilation(rm, S8) & light)
    fr[rm, 3] = 0
    return int(rm.sum())


def defringe_frame(fr):
    """白フチ：半透明の画素は白との混ざりをほどき、ふちの白っぽい不透明な画素は内側の色にする"""
    a = fr.astype(float)
    al = a[..., 3] / 255.0
    rgb = a[..., :3]
    semi = (al > 0.04) & (al < 0.94)
    F = np.clip((rgb - (1 - al[..., None]) * 255) / np.maximum(al[..., None], 0.04), 0, 255)
    out = rgb.copy()
    out[semi] = F[semi]
    op = al > 0.16
    inner = ndi.binary_erosion(op, iterations=2)
    ring = op & ~inner & (al >= 0.94)
    lum = out.mean(2)
    ker = np.ones((5, 5))
    s = np.stack([ndi.convolve(out[..., c] * inner, ker, mode='constant') for c in range(3)], -1)
    cnt = ndi.convolve(inner.astype(float), ker, mode='constant')
    mean = s / np.maximum(cnt[..., None], 1)
    fix = ring & (cnt >= 3) & (lum - mean.mean(2) > 55) & (lum > 170)
    out[fix] = mean[fix]
    fr[..., :3] = np.clip(out, 0, 255).round().astype(np.uint8)
    return int(semi.sum() + fix.sum())


def run(cmd, mid, dry):
    meta = load(mid)
    if meta.get('cleaned') and not dry:
        print(f'{mid}: 処理済み（{meta["cleaned"]}）のため何もしません')
        return
    total = {}
    for act, m in meta['actions'].items():
        p = os.path.join(DIR, os.path.basename(m['path']))
        img = np.array(Image.open(p).convert('RGBA'))
        n, fw = m['frame_count'], m['frame_width']
        cnt = {'lines': 0, 'pockets': 0, 'defringe': 0}
        for fr in frames(img, n, fw):
            if cmd in ('lines', 'all'):
                cnt['lines'] += lines_frame(fr)
            if cmd in ('pockets', 'all') and mid in POCKETS and act not in POCKETS[mid][1]:
                cnt['pockets'] += pockets_frame(fr, POCKETS[mid][0])
            if cmd in ('defringe', 'all'):
                cnt['defringe'] += defringe_frame(fr)
        for k, v in cnt.items():
            total[k] = total.get(k, 0) + v
        if not dry:
            # 提供素材と同じ形式（色は非可逆 quality 90・透明度は可逆）。透明な画素の色は捨てる（exact=False）
            Image.fromarray(img).save(p, 'WEBP', quality=90, method=6, alpha_quality=100, exact=False)
    print(mid, ' '.join(f'{k} {v}' for k, v in total.items() if v))
    if not dry and cmd == 'all':
        meta['cleaned'] = 'tools/clean-elite-sheets.py all（足元の線・白背景の残り・白フチ）'
        with open(os.path.join(DIR, mid + '.motion.json'), 'w', encoding='utf-8') as f:
            json.dump(meta, f, ensure_ascii=False, indent=2)
            f.write('\n')


if __name__ == '__main__':
    if len(sys.argv) < 2 or sys.argv[1] not in ('all', 'lines', 'pockets', 'defringe'):
        print(__doc__ or 'usage: clean-elite-sheets.py {all|lines|pockets|defringe} {素材ID|all} [--dry]')
        sys.exit(1)
    cmd = sys.argv[1]
    arg = sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith('--') else 'all'
    dry = '--dry' in sys.argv
    for mid in ids_of(arg):
        run(cmd, mid, dry)
