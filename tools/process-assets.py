#!/usr/bin/env python3
# =============================================================
# 提供素材パック（個別 WebP・manifest.json）をゲーム用に整えて assets/ へ書き出す
#
#   python3 tools/process-assets.py <素材パックを展開したフォルダ> [--only カテゴリ] [--preview DIR]
#
# 提供された画像そのものを使い、次の後処理だけを行う（絵を描き直すことはしない）：
#   戦闘用スプライト … 隣の枠へはみ出した部分を元の素材に戻す（木の枝葉が枯れ木の枠に入っていた等）、
#                      白いフチ（背景透過の残り）を外周 1〜2px だけ除去、キャラの両足のあいだの影の残りを除去、
#                      輪郭のアルファを二値化して
#                      ドット絵の輪郭をくっきりさせる、足元に焼き込まれた灰色の影を除去、
#                      敵・ボス・地形の内側に残った純白の穴を透明化（キャラの白い髪・翼・服は対象外）
#   戦闘用の地面     … 外周の数 px（切り出しの境目）を落とし、上下左右の継ぎ目をなじませて
#                      繰り返し配置しても境界が出ないようにする。明るさを測って暗幕の濃さを記録
#   イラスト         … 立ち絵・ちびキャラの白いフチを除去。エリートのイラスト（白背景のカード切り出し）は
#                      外周から続く白い背景を透過。巨大・隠しボス（全面に絵がある）・カード・装備アイコンはそのまま
# 結果：assets/ 以下の同じパスに WebP、assets/_source/processing.json に処理内容と注意点
# 必要：Python 3 / Pillow / numpy / scipy
# =============================================================
import json, os, sys, shutil
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ASSETS = os.path.join(ROOT, 'assets')
SRC = sys.argv[1] if len(sys.argv) > 1 else None
PREVIEW = sys.argv[sys.argv.index('--preview') + 1] if '--preview' in sys.argv else None
if not SRC or not os.path.exists(os.path.join(SRC, 'manifest.json')):
    sys.exit('usage: python3 tools/process-assets.py <素材パックのフォルダ（manifest.json がある場所）> [--preview DIR]')

N4 = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], bool)
log = {'version': 1, 'note': 'tools/process-assets.py の処理記録。', 'items': {}, 'warnings': []}


def lum(rgb):
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def defringe(rgb, a, passes=2):
    """外周の白っぽい半透明・明灰色の画素を最大 passes 回はがす"""
    removed = 0
    mn = rgb.min(2); sat = rgb.max(2) - mn
    for _ in range(passes):
        solid = a >= 128
        outside = ~ndi.binary_dilation(solid, structure=N4) | (a == 0)
        edge = (a > 0) & ndi.binary_dilation(a == 0, structure=N4)
        whiteish = (mn >= 172) & (sat <= 30)
        faint = (a < 200) & (mn >= 120)
        kill = edge & (whiteish | faint)
        if not kill.any():
            break
        a[kill] = 0
        removed += int(kill.sum())
    return removed


def binarize(a):
    a[:] = np.where(a >= 128, 255, 0)


def remove_baked_shadow(rgb, a):
    """足元に焼き込まれた平坦な灰色の影（下端に接する低彩度・明るい灰色）を除去"""
    solid = a > 0
    ys, xs = np.where(solid)
    if not len(ys):
        return 0
    y0, y1 = ys.min(), ys.max()
    h = y1 - y0 + 1
    mn = rgb.min(2); mx = rgb.max(2); sat = mx - mn
    L = lum(rgb)
    # 3×3 の明るさのばらつき（平坦な影だけを対象にし、銀の鎧・白いブーツの模様は残す）
    m1 = ndi.uniform_filter(L, 3); m2 = ndi.uniform_filter(L * L, 3)
    flat = np.sqrt(np.maximum(m2 - m1 * m1, 0)) < 9
    # 影はディザ（市松）で描かれていることが多いので平坦さは見ず、形と位置で判定する：
    # 下端まで届く・横長・輪郭に接する・灰色だけでできた領域
    grey = solid & (sat <= 16) & (L >= 105) & (L <= 215)
    zone = np.zeros_like(solid); zone[max(y0, y1 - int(h * 0.22)):y1 + 1] = True
    cand = grey & zone
    border = ndi.binary_dilation(~solid, structure=N4)
    lab, n = ndi.label(cand, structure=N4)
    removed = 0
    for i in range(1, n + 1):
        comp = lab == i
        area = int(comp.sum())
        if area < 40 or not (comp & border).any():
            continue
        cy, cx = np.where(comp)
        if cy.max() >= y1 - max(4, int(h * 0.09)) and (cx.max() - cx.min() + 1) >= 1.2 * (cy.max() - cy.min() + 1):
            a[comp] = 0; removed += area
    # 本体から離れた灰色だけの塊（コウモリの下の影など）
    lab, n = ndi.label(a > 0, structure=np.ones((3, 3)))
    if n > 1:
        sizes = ndi.sum(np.ones_like(L), lab, range(1, n + 1))
        big = int(np.argmax(sizes)) + 1
        for i in range(1, n + 1):
            if i == big:
                continue
            comp = lab == i
            yy = np.where(comp)[0]
            greyshare = (comp & (sat <= 16) & (L >= 110)).sum() / max(1, comp.sum())
            if greyshare > 0.8 and yy.mean() > y0 + h * 0.7:
                a[comp] = 0; removed += int(comp.sum())
    return removed


def remove_foot_patch(rgb, a, zone=0.32):
    """キャラの両足のあいだに閉じ込められた影の残り（無彩色の明るい灰色）を除去する。
    下 32% の範囲・横方向の中央 40% に重心があり、平均彩度 5.5 以下・60px 以上の塊だけが対象
    （左右に持つ武器の刃・骸骨などの白い描き込みは中央から外れるので残る）"""
    solid = a > 0
    ys = np.where(solid)[0]
    if not len(ys):
        return 0
    y0, y1 = ys.min(), ys.max(); h = y1 - y0 + 1
    xs = np.where(solid.any(0))[0]; x0, x1 = xs.min(), xs.max(); wd = x1 - x0 + 1
    mn = rgb.min(2); sat = rgb.max(2) - mn
    cand = solid & (sat <= 10) & (lum(rgb) >= 150)
    cand[:int(y1 - h * zone)] = False
    lab, n = ndi.label(cand, structure=N4)
    removed = 0
    for i in range(1, n + 1):
        comp = lab == i
        area = int(comp.sum())
        if area < 60 or float(sat[comp].mean()) > 5.5:
            continue
        cx = np.argwhere(comp)[:, 1].mean()
        if x0 + wd * 0.3 <= cx <= x0 + wd * 0.7:
            a[comp] = 0; removed += area
    return removed


def punch_white_holes(rgb, a, min_area=10):
    """シルエットの内側に閉じ込められた純白の領域（背景の取り残し）を透明にする"""
    solid = a > 0
    mn = rgb.min(2); sat = rgb.max(2) - mn
    white = solid & (mn >= 236) & (sat <= 16)
    lab, n = ndi.label(white, structure=N4)
    removed = 0
    for i in range(1, n + 1):
        comp = lab == i
        area = comp.sum()
        if area < min_area:
            continue
        if mn[comp].mean() >= 242:
            a[comp] = 0; removed += int(area)
    return removed


# 白い部分がデザインに含まれない素材：背景色（白〜明るい灰色）の取り残しを強めに抜く
STRONG_HOLES = {'battle.elites.ancient_treant', 'battle.props.pine', 'battle.props.dead_tree'}

# 切り出し枠からはみ出して隣の素材に入り込んだ部分を元の素材へ戻す（同じ原画シートの隣り合う枠）
#   {はみ出した素材: 入り込まれた右隣の素材}。右隣の左端に接し、右隣の本体とつながっていない塊を移す
STITCH_RIGHT = {'battle.props.tree': 'battle.props.dead_tree'}


def stitch_right(a_img, b_img, dy):
    """a の右端から b の左端へはみ出した塊を a の右に付け足し、b から消す。dy = b の上端 - a の上端"""
    A = np.asarray(a_img.convert('RGBA')).copy(); B = np.asarray(b_img.convert('RGBA')).copy()
    ab, bb = A[..., 3] > 0, B[..., 3] > 0
    lab, n = ndi.label(bb, structure=np.ones((3, 3)))
    if n < 2:
        return a_img, b_img, 0
    sizes = ndi.sum(bb, lab, range(1, n + 1)); big = int(np.argmax(sizes)) + 1
    rows = np.arange(B.shape[0])
    ar = rows + dy
    ok = (ar >= 0) & (ar < A.shape[0])
    touch = np.zeros(B.shape[0], bool)
    touch[ok] = ab[ar[ok], -1] & bb[ok, 0]
    ids = set(np.unique(lab[touch, 0])) - {0, big}
    if not ids:
        return a_img, b_img, 0
    piece = np.isin(lab, list(ids))
    ys, xs = np.where(piece)
    W = A.shape[1] + xs.max() + 1
    out = np.zeros((A.shape[0], W, 4), np.uint8); out[:, :A.shape[1]] = A
    ty = ys + dy; keep = (ty >= 0) & (ty < A.shape[0])
    out[ty[keep], A.shape[1] + xs[keep]] = B[ys[keep], xs[keep]]
    B[piece] = 0
    return Image.fromarray(out, 'RGBA'), Image.fromarray(B, 'RGBA'), int(piece.sum())


def punch_light_holes(rgb, a, min_area=6):
    solid = a > 0
    mn = rgb.min(2); sat = rgb.max(2) - mn
    light = solid & (mn >= 190) & (sat <= 36)
    lab, n = ndi.label(light, structure=N4)
    removed = 0
    for i in range(1, n + 1):
        comp = lab == i
        area = int(comp.sum())
        if area >= min_area:
            a[comp] = 0; removed += area
    return removed


def trim_noise(a, min_comp=6):
    lab, n = ndi.label(a > 0, structure=np.ones((3, 3)))
    if not n:
        return
    sizes = ndi.sum(np.ones(a.shape), lab, range(1, n + 1))
    for i, s in enumerate(sizes, 1):
        if s < min_comp:
            a[lab == i] = 0


def seamless(rgb, crop=3, feather=28):
    """外周を落としてから、半分ずらした画像と中央・周辺で合成し、繰り返しても継ぎ目が出ないようにする"""
    t = rgb[crop:-crop, crop:-crop].astype(np.float32)
    h, w = t.shape[:2]
    rolled = np.roll(np.roll(t, h // 2, 0), w // 2, 1)
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)).astype(np.float32)
    # 境目が直線にならないよう、なめらかな揺らぎを加える
    rng = np.random.default_rng(7)
    noise = ndi.gaussian_filter(rng.standard_normal((h, w)), 6)
    noise = noise / (np.abs(noise).max() + 1e-6) * 8
    wgt = np.clip((d + noise - 4) / feather, 0, 1)[..., None]
    out = t * wgt + rolled * (1 - wgt)
    return out.clip(0, 255).astype(np.uint8)


def save(img, rel, lossless=False, q=92):
    path = os.path.join(ASSETS, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if lossless:
        img.save(path, 'WEBP', lossless=True, quality=100, method=6)
    else:
        img.save(path, 'WEBP', quality=q, method=6, alpha_quality=100)


def process_sprite(src, rel, cat, key=''):
    im = (Image.open(src) if isinstance(src, str) else src).convert('RGBA')
    arr = np.asarray(im).astype(np.int32)
    rgb = arr[..., :3].astype(np.float32); a = arr[..., 3].copy()
    info = {}
    info['fringe'] = defringe(rgb, a)
    if cat in ('battle/characters', 'battle/monsters', 'battle/elites', 'battle/bosses', 'battle/hidden_bosses'):
        info['shadow'] = remove_baked_shadow(rgb, a)
    if cat == 'battle/characters':
        info['shadow'] += remove_foot_patch(rgb, a)
    if cat in ('battle/monsters', 'battle/elites', 'battle/bosses', 'battle/hidden_bosses', 'battle/props'):
        info['holes'] = punch_white_holes(rgb, a)
    if key in STRONG_HOLES:
        info['holes'] = info.get('holes', 0) + punch_light_holes(rgb, a)
        info['fringe'] += defringe(rgb, a)
    binarize(a)
    trim_noise(a)
    out = Image.fromarray(np.dstack([arr[..., :3].astype(np.uint8), a.astype(np.uint8)]), 'RGBA')
    # 余白を詰める（上下左右 2px は残す）。足元基準は下端中央なので、下端も詰めて揃える
    bb = out.getbbox()
    if bb:
        x0, y0, x1, y1 = bb
        out = out.crop((max(0, x0 - 2), max(0, y0 - 2), min(out.width, x1 + 2), min(out.height, y1 + 2)))
    save(out, rel)
    info['size'] = list(out.size)
    return info


def process_illust(src, rel):
    im = Image.open(src).convert('RGBA')
    arr = np.asarray(im).astype(np.int32)
    rgb = arr[..., :3].astype(np.float32); a = arr[..., 3].copy()
    fr = defringe(rgb, a, passes=1)
    out = Image.fromarray(np.dstack([arr[..., :3].astype(np.uint8), a.astype(np.uint8)]), 'RGBA')
    save(out, rel, q=92)
    return {'fringe': fr, 'size': list(out.size)}


def cutout_card(im):
    """白い背景に置かれたイラスト（カード切り出し）を背景透過にする。外周から連続する白だけを抜き、
    閉じた白い領域は背景と同じ色・無彩色のときだけ抜く（白い毛皮・光などの描き込みは残す）"""
    rgb = np.asarray(im.convert('RGB')).astype(np.float32)
    H, W = rgb.shape[:2]
    mn = rgb.min(2); sat = rgb.max(2) - mn
    cand = (mn >= 218) & (sat <= 30)
    lab, n = ndi.label(cand, structure=N4)
    border = np.zeros((H, W), bool); border[0, :] = border[-1, :] = border[:, 0] = border[:, -1] = True
    touch = np.unique(lab[border & (lab > 0)])
    bg = np.isin(lab, touch[touch > 0])
    # 手足の間など閉じた背景：背景と同じ明るさ・ほぼ無彩色の大きめの領域
    bgc = np.median(rgb[bg], 0) if bg.any() else np.array([250, 250, 250])
    for i in range(1, n + 1):
        if i in touch: continue
        comp = lab == i
        area = comp.sum()
        if area < 40: continue
        mc = rgb[comp].mean(0)
        if np.abs(mc - bgc).max() <= 7 and sat[comp].mean() <= 10:
            bg |= comp
    a = np.where(bg, 0.0, 1.0)
    # 輪郭を柔らかく：背景に接する前景 2px を白さから推定したアルファに
    ring = (~bg) & ndi.binary_dilation(bg, structure=N4, iterations=2)
    white = np.clip((mn - 120) / (bgc.min() - 120), 0, 1)
    a[ring] = np.clip(1 - white[ring], 0.0, 1.0) ** 0.8
    a[ring & (a < 0.12)] = 0
    # 白背景との混色を戻す
    al = np.maximum(a, 1e-3)[..., None]
    out = np.where(a[..., None] > 0, (rgb - (1 - al) * bgc) / al, 0).clip(0, 255)
    # 隣のコマからの混入：外周に接する小さな塊を除去
    lab2, n2 = ndi.label(a > 0, structure=np.ones((3, 3)))
    if n2 > 1:
        sizes = ndi.sum(np.ones((H, W)), lab2, range(1, n2 + 1))
        big = sizes.max()
        for i, s in enumerate(sizes, 1):
            comp = lab2 == i
            if s < big * 0.006 or ((comp & border).any() and s < big * 0.12):
                a[comp] = 0
    rgba = np.dstack([out, a * 255]).astype(np.uint8)
    o = Image.fromarray(rgba, 'RGBA')
    bb = o.getbbox()
    if bb:
        o = o.crop((max(0, bb[0] - 2), max(0, bb[1] - 2), min(W, bb[2] + 2), min(H, bb[3] + 2)))
    return o


def process_card(src, rel):
    out = cutout_card(Image.open(src))
    save(out, rel, q=92)
    return {'cutout': True, 'size': list(out.size)}


def process_ground(src, rel):
    im = Image.open(src).convert('RGB')
    rgb = np.asarray(im)
    out = seamless(rgb)
    L = lum(out.astype(np.float32)).mean()
    # 明るい地面ほど濃い暗幕（キャラ・敵・予兆を見やすくする）
    dim = float(np.clip((L - 70) / 260, 0, 0.45))
    save(Image.fromarray(out, 'RGB'), rel, q=90)
    return {'size': [out.shape[1], out.shape[0]], 'luma': round(float(L), 1), 'dim': round(dim, 3)}


def main():
    m = json.load(open(os.path.join(SRC, 'manifest.json'), encoding='utf-8'))
    only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
    if only:  # 一部だけ作り直すときは既存の処理記録を引き継ぐ
        try:
            log['items'].update(json.load(open(os.path.join(ASSETS, '_source', 'processing.json'), encoding='utf-8'))['items'])
        except (OSError, ValueError, KeyError):
            pass
    # はみ出しの付け直し（処理の前に元画像の段階で行う）
    by_key = {a['asset_key']: a for a in m['assets']}
    pre = {}
    for ka, kb in STITCH_RIGHT.items():
        A, B = by_key.get(ka), by_key.get(kb)
        if not A or not B or A['crop_xyxy'][2] != B['crop_xyxy'][0]:
            log['warnings'].append('stitch skipped: ' + ka + ' / ' + kb)
            continue
        ia, ib, moved = stitch_right(Image.open(os.path.join(SRC, A['path'])), Image.open(os.path.join(SRC, B['path'])), B['crop_xyxy'][1] - A['crop_xyxy'][1])
        pre[ka], pre[kb] = ia, ib
        log['warnings'].append('stitched %d px from %s back to %s' % (moved, kb, ka))
    for a in m['assets']:
        cat = a['category']
        if only and not cat.startswith(only):
            continue
        rel = a['path'][len('assets/'):] if a['path'].startswith('assets/') else a['path']
        src = os.path.join(SRC, a['path'])
        if cat.startswith('battle/') and cat != 'battle/effects':
            info = process_sprite(pre.get(a['asset_key'], src), rel, cat, a['asset_key'])
            if a['asset_key'] in pre:
                info['stitched'] = True
        elif cat == 'battle/effects':
            # エフェクトは光のにじみも表現の一部なので、外周の白い半透明だけ軽く除去
            info = process_illust(src, rel)
        elif cat == 'worlds/ground':
            info = process_ground(src, rel)
        elif cat in ('illustrations/portraits', 'illustrations/chibi_reference', 'illustrations/monsters'):
            info = process_illust(src, rel)
        elif cat == 'illustrations/elites':
            # 白背景のカード切り出し。図鑑・ボス警告で暗い背景に重ねるため背景を透過する
            info = process_card(src, rel)
        else:
            dst = os.path.join(ASSETS, rel)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copyfile(src, dst)
            info = {'copied': True}
        info['flags'] = a['flags']
        log['items'][a['asset_key']] = info
    os.makedirs(os.path.join(ASSETS, '_source'), exist_ok=True)
    for f in ('manifest.json', 'asset_index.csv', 'README_ja.md'):
        if os.path.exists(os.path.join(SRC, f)):
            shutil.copyfile(os.path.join(SRC, f), os.path.join(ASSETS, '_source', f))
    with open(os.path.join(ASSETS, '_source', 'processing.json'), 'w', encoding='utf-8') as f:
        json.dump(log, f, ensure_ascii=False, indent=1)
    print('processed', len(log['items']))


if __name__ == '__main__':
    main()
