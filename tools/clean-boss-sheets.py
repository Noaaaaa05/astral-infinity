#!/usr/bin/env python3
# =============================================================
# 巨大ボスの戦闘モーション（assets/battle/boss_animations/{ボスID}_{動作}.webp と {ボスID}.motion.json）の後処理
#   見た目だけを直す。コマ数・コマの大きさ（192×192）・基準点（anchor_px）は変えない。
#
#   python3 tools/clean-boss-sheets.py lines {ボスID|all} [--dry]
#       元の素材シートの枠線（灰色 RGB≒150・彩度 0・半透明の細い直線）を透明にする。
#       灰色で彩度がほぼ無く、横か縦に 14px（--min）以上まっすぐ続く太さ 3px 以下の画素だけを対象にする（岩・鎧の灰色は残る）
#       灰色の無い絵（炎・金・水のボス）は --min 6 でもう一度かけると、本体の下に残った短い切れ目も消える
#   python3 tools/clean-boss-sheets.py edges {ボスID|all} [--max 2500] [--band 3] [--dry]
#       隣のコマ・下の段の切れ端：本体（いちばん大きな塊）とつながっていない塊のうち、コマの端（--band px 以内）に触れていて
#       --max 画素以下のものを透明にする。エフェクトの粒子も端に触れていれば消えるので、--only で絞れる
#   python3 tools/clean-boss-sheets.py feather {ボスID|all} [--px 12] [--dry]
#       コマの端でまっすぐ切れた体・エフェクト（元の切り出し枠より大きい所。切れた先の画素は元から無い）を、
#       端から --px の幅で徐々に透明にして目立たなくする。端の列に不透明な画素がある辺だけ
#   python3 tools/clean-boss-sheets.py defringe {ボスID} [--dry]
#       透過の白フチ（tools/clean-motion-sheets.py の defringe と同じ判定）
#   python3 tools/clean-boss-sheets.py recut {ボスID} --only combo;recover [--dry]
#       切り出し位置のずれ（コマの途中で体が切れ、隣のコマの切れ端が入る）を直す：source.json の枠どおりに並べて元の段に戻し、
#       ポーズのあいだのいちばん透明な列で切り直してコマの左右中央に置く（assets/_source/motion/giant16/{ボスID}.source.json を使う）
#   python3 tools/clean-boss-sheets.py fit {ボスID|all} [--dry]
#       動作ごとの大きさ・足元の位置のずれ（元のシートの段ごとに縮尺と位置が違う）を測り、
#       motion.json の各動作に "fit": [dx, dy, scale] を書く（画像は変えない。描画のときに使う）。
#       基準：立ち姿の動作の 1 コマ目の本体の高さの中央値・足元＝anchor_px の y・左右の中心＝待機の中心
#   python3 tools/clean-boss-sheets.py encode {ボスID|all} [--q 90]
#       最後に 1 回だけ：非可逆 WebP（色 quality --q・透明度は可逆）に変換して容量を減らす。
#       motion.json に "encoded" を書き、2 回目以降は何もしない（劣化を重ねない）
#   共通：--only idle:0,1;cast:3 で動作とコマを絞る
#   処理した画素数を表示する。lines / edges / defringe は可逆（lossless）の WebP で上書きする
# =============================================================
import os, sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DIR = os.path.join(ROOT, 'assets', 'battle', 'boss_animations')
S8 = np.ones((3, 3), int)
# 立ち姿で始まる動作（大きさ・足元の基準を測る）
STAND = ['idle', 'move', 'attack', 'combo', 'cast', 'ranged', 'area', 'recover', 'telegraph', 'ultimate', 'hurt', 'enrage',
         'breath', 'roar', 'sweep', 'slam', 'guard', 'beam', 'death']


def load_json(bid):
    return json.load(open(os.path.join(DIR, bid + '.motion.json'), encoding='utf-8'))


def save_json(bid, j):
    with open(os.path.join(DIR, bid + '.motion.json'), 'w', encoding='utf-8') as f:
        json.dump(j, f, ensure_ascii=False, indent=2)
        f.write('\n')


def boss_ids(arg):
    if arg != 'all':
        return arg.split(',')
    return sorted(f[:-len('.motion.json')] for f in os.listdir(DIR) if f.endswith('.motion.json'))


def parse_only(spec):
    if not spec:
        return None
    out = {}
    for part in spec.split(';'):
        a, _, fr = part.partition(':')
        out[a] = set(int(x) for x in fr.split(',')) if fr else None
    return out


def runs(m):
    """各画素が属する横方向の連続の長さ"""
    H, W = m.shape
    out = np.zeros((H, W), int)
    for y in range(H):
        row = m[y]
        if not row.any():
            continue
        d = np.diff(np.concatenate([[0], row.astype(int), [0]]))
        st, en = np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]
        for s, e in zip(st, en):
            out[y, s:e] = e - s
    return out


def lines_frame(fr, minrun=14):
    rgb = fr[..., :3].astype(int)
    al = fr[..., 3]
    gray = (al > 8) & (np.abs(rgb - 150).max(2) <= 14) & ((rgb.max(2) - rgb.min(2)) <= 8)
    if not gray.any():
        return 0
    hr, vr = runs(gray), runs(gray.T).T
    # 太さ：線に直角な方向の連続が 3px 以下
    line = gray & (((hr >= minrun) & (vr <= 3)) | ((vr >= minrun) & (hr <= 3)))
    n = int(line.sum())
    fr[line, 3] = 0
    return n


def edges_frame(fr, maxpx, band):
    H, W = fr.shape[:2]
    m = fr[..., 3] > 20
    lab, k = ndi.label(m, S8)
    if k < 2:
        return 0
    sizes = ndi.sum(m, lab, range(1, k + 1))
    main = int(np.argmax(sizes)) + 1
    n = 0
    for c in range(1, k + 1):
        if c == main or sizes[c - 1] > maxpx:
            continue
        ys, xs = np.nonzero(lab == c)
        if xs.min() < band or xs.max() >= W - band or ys.min() < band or ys.max() >= H - band:
            sel = lab == c
            # 半透明のにじみ（alpha ≤ 20）も一緒に消す
            sel = ndi.binary_dilation(sel, S8, iterations=1) & (lab == 0) | sel
            fr[sel, 3] = 0
            n += int(sel.sum())
    return n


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
        mm = inner[y0:y1, x0:x1]
        if mm.sum() < 3:
            continue
        c = rgb[y0:y1, x0:x1][mm]
        if lum[y, x] - c.mean() < 90:
            continue
        fr[y, x, :3] = c.mean(0).round().astype(np.uint8)
        n += 1
    return n


def each_sheet(bid, only):
    j = load_json(bid)
    FW = j['frame_width']
    for act, A in j['actions'].items():
        if only is not None and act not in only:
            continue
        p = os.path.join(DIR, os.path.basename(A['path']))
        yield act, A, p, FW, (only or {}).get(act)


def feather_frame(fr, px, minlen=25):
    """コマの中で絵が縦にまっすぐ切れている所（元の切り出し枠の端。切れた先の画素は元から無い）を探し、
    切れ目から内側へ px の幅で徐々に透明にする。切れ目＝隣の列が透明で、不透明な画素が縦に minlen 行以上並ぶ列。
    左半分では左向きの切れ目、右半分では右向きの切れ目だけを見る（本体の輪郭の直線は普通これより短い）"""
    al = fr[..., 3].astype(float)
    H, W = al.shape
    ramp = (np.arange(px) + 1) / (px + 1)
    n = 0
    for side in ('L', 'R'):
        best, bx, rows = 0, None, None
        xs = range(1, W // 2) if side == 'L' else range(W // 2, W - 1)
        for x in xs:
            nb = x - 1 if side == 'L' else x + 1
            r = (al[:, x] > 60) & (al[:, nb] < 8)
            c = int(r.sum())
            if c > best:
                best, bx, rows = c, x, r
        if best < minlen:
            continue
        ys = np.nonzero(rows)[0]
        y0, y1 = max(0, ys.min() - 4), min(H, ys.max() + 5)
        if side == 'L':
            seg = al[y0:y1, bx:bx + px]
            seg *= ramp[None, :seg.shape[1]]
        else:
            seg = al[y0:y1, max(0, bx - px + 1):bx + 1]
            seg *= ramp[::-1][None, -seg.shape[1]:]
        n += int((seg > 1).sum())
    fr[..., 3] = np.clip(al, 0, 255).astype(np.uint8)
    return n


def run_pixels(mode, bid, dry, only, maxpx=2500, band=3, minrun=14):
    total = 0
    for act, A, p, FW, frames in each_sheet(bid, only):
        im = np.array(Image.open(p).convert('RGBA'))
        n_act = 0
        for i in range(A['frame_count']):
            if frames is not None and i not in frames:
                continue
            fr = im[:, i * FW:(i + 1) * FW]
            if mode == 'lines':
                n = lines_frame(fr, minrun)
            elif mode == 'edges':
                n = edges_frame(fr, maxpx, band)
            elif mode == 'feather':
                n = feather_frame(fr, maxpx)
            else:
                n = defringe_frame(fr)
            n_act += n
        if n_act:
            print(f'  {bid} {act}: {n_act}px')
            total += n_act
            if not dry:
                Image.fromarray(im).save(p, 'WEBP', lossless=True, quality=100, method=6, exact=True)
    print(f'{mode} {bid}: {total}px' + (' (dry)' if dry else ''))


def measure(fr):
    al = fr[..., 3]
    m = al > 60
    lab, k = ndi.label(m, S8)
    if not k:
        return None
    sizes = ndi.sum(m, lab, range(1, k + 1))
    main = lab == (int(np.argmax(sizes)) + 1)
    ys, xs = np.nonzero(main)
    return {'top': int(ys.min()), 'feet': int(ys.max()), 'cx': (int(xs.min()) + int(xs.max())) / 2, 'h': int(ys.max() - ys.min() + 1),
            'w': int(xs.max() - xs.min() + 1)}


def run_fit(bid, dry):
    j = load_json(bid)
    FW = j['frame_width']
    ax, ay = j['anchor_px']
    M = {}
    for act, A in j['actions'].items():
        im = np.asarray(Image.open(os.path.join(DIR, os.path.basename(A['path']))).convert('RGBA'))
        M[act] = measure(im[:, 0:FW])
    hs = sorted(M[a]['h'] for a in STAND if a in M and M[a])
    ws = sorted(M[a]['w'] for a in STAND if a in M and M[a])
    ref_h, ref_w = hs[len(hs) // 2], ws[len(ws) // 2]

    def scale_of(mm):
        # 高さと幅の比がそろっているときだけ「段の縮尺の違い」とみなす（そろわない＝ポーズの違い。縮尺は変えない）
        sh_, sw_ = ref_h / mm['h'], ref_w / mm['w']
        if abs(sh_ - sw_) > 0.08 * max(sh_, sw_):
            return 1.0
        s_ = (sh_ + sw_) / 2
        return 1.0 if abs(s_ - 1) < 0.03 else max(0.85, min(1.2, s_))
    idle = M['idle']
    s_idle = scale_of(idle)
    ref_cx = ax + (idle['cx'] - ax) * s_idle
    out = {}
    for act, A in j['actions'].items():
        mm = M[act]
        if act in STAND or act == 'idle':
            s = scale_of(mm)
            dy = -(mm['feet'] - ay) * s
            dx = -(mm['cx'] - ax) * s + (ref_cx - ax)
        else:
            # 立ち姿で始まらない動作（走り・突進・出現・消滅・倒れ）は、近い動作の補正をそのまま使う
            base = 'move' if act in ('run', 'charge') else 'idle'
            out[act] = None
            out.setdefault('_alias', {})[act] = base
            continue
        dx = max(-8.0, min(8.0, dx))  # 1 コマ目のポーズで中心が大きくずれる段（翼を広げ始めている等）は 8px まで
        out[act] = [round(dx, 1), round(dy, 1), round(s, 3)]
    for act, base in out.pop('_alias', {}).items():
        out[act] = out.get(base) or out['idle']
    for act, A in j['actions'].items():
        f = out[act]
        if f == [0.0, 0.0, 1.0] or (abs(f[0]) < 1.5 and abs(f[1]) < 1.5 and f[2] == 1.0):
            A.pop('fit', None)
        else:
            A['fit'] = f
        print(f'  {bid} {act:9} fit {A.get("fit")}')
    j['fit_ref'] = {'body_h': ref_h, 'note': 'fit=[dx,dy,scale]: 描画のときコマを scale 倍し (dx,dy) ずらす（192px のコマ座標）'}
    if not dry:
        save_json(bid, j)


SRC = os.path.join(ROOT, 'assets', '_source', 'motion', 'giant16')


def run_recut(bid, dry, only):
    """元のシートの切り出し位置のずれ（コマの途中で体が切れ、隣のコマの切れ端が入る）を直す。
    各コマは「切り出し枠（source.json の rects_xyxy）を同じ倍率で拡大し、コマの左右中央に置いたもの」なので、
    枠の位置どおりに並べ直すと元の段に戻る。戻した段で体の中心（ポーズ）を数え、ポーズとポーズのあいだの
    いちばん透明な列で切り直し、ポーズの中心をコマの左右中央に置く（縦の位置・倍率は変えない）。
    ポーズの数が元のコマ数と違う段（推定の誤り）は、motion.json の frame_count も直す"""
    j = load_json(bid)
    FW, FH = j['frame_width'], j['frame_height']
    rects = {r['action']: r['rects_xyxy'] for r in json.load(open(os.path.join(SRC, bid + '.source.json')))}
    changed = False
    for act, A, p, _, _ in each_sheet(bid, only):
        R = rects[act]
        n = A['frame_count']
        im = np.array(Image.open(p).convert('RGBA'))
        al = im[..., 3].astype(int)
        # 段の倍率：内容の幅 ÷ 枠の幅 の最大（内容は枠からはみ出さない）
        sc = []
        for i, (x0, y0, x1, y1) in enumerate(R):
            cols = np.nonzero((al[:, i * FW:(i + 1) * FW] > 8).any(0))[0]
            if len(cols):
                sc.append((cols.max() - cols.min() + 1) / (x1 - x0))
        s = float(np.percentile(sc, 90))
        # 並べ直し
        W = int(round((R[-1][2] - R[0][0]) * s)) + 4
        canvas = np.zeros((FH, W, 4), np.uint8)
        X = []
        for i, (x0, y0, x1, y1) in enumerate(R):
            w = (x1 - x0) * s
            fx0 = int(round(FW / 2 - w / 2))
            fx1 = min(FW, int(round(FW / 2 + w / 2)))
            cx0 = int(round((x0 - R[0][0]) * s))
            seg = im[:, i * FW + max(0, fx0):i * FW + fx1]
            cw = min(seg.shape[1], W - cx0)
            dst = canvas[:, cx0:cx0 + cw]
            src_ = seg[:, :cw]
            m = src_[..., 3] > dst[..., 3]
            dst[m] = src_[m]
            X.append(cx0)
        X.append(W)
        # ポーズの中心：体の下半分（足元から上へ 70px）の不透明な列の数をならした山
        band = (canvas[max(0, j['anchor_px'][1] - 70):j['anchor_px'][1] - 4, :, 3] > 60).sum(0).astype(float)
        sm = np.convolve(band, np.ones(41) / 41, mode='same')
        md = int(W / n * 0.6)
        peaks = []
        for x in np.argsort(-sm):
            if sm[x] < sm.max() * 0.35:
                break
            if all(abs(int(x) - q) >= md for q in peaks):
                peaks.append(int(x))
        peaks.sort()
        col = (canvas[..., 3] > 8).sum(0).astype(float)
        cuts = [0]
        for k in range(1, len(peaks)):
            lo, hi = peaks[k - 1] + 20, peaks[k] - 20
            w_ = col[lo:hi]
            best = np.nonzero(w_ <= w_.min() + 0.5)[0]
            mid = (peaks[k - 1] + peaks[k]) / 2
            cuts.append(lo + int(best[np.argmin(np.abs(lo + best - mid))]))
        cuts.append(W)
        m_ = len(peaks)
        out = np.zeros((FH, FW * m_, 4), np.uint8)
        for i in range(m_):
            a_, b_ = cuts[i], cuts[i + 1]
            # ポーズの中心をコマの左右中央（基準点の x）に置く。はみ出す分は切る
            ox = j['anchor_px'][0] - (peaks[i] - a_)
            sa, da = a_, ox
            if da < 0:
                sa -= da; da = 0
            w = min(b_ - sa, FW - da)
            out[:, i * FW + da:i * FW + da + w] = canvas[:, sa:sa + w]
        print(f'  {bid} {act}: scale {s:.2f} ポーズ {m_}（元のコマ数 {n}） 中心 {peaks}')
        if not dry:
            Image.fromarray(out).save(p, 'WEBP', lossless=True, quality=100, method=6, exact=True)
            if m_ != n:
                A = j['actions'][act]
                A['frame_count'] = m_
                A['recut_note'] = f'元のコマ数 {n} は推定の誤り。段を並べ直すとポーズが {m_} 個（tools/clean-boss-sheets.py recut）'
                changed = True
    if not dry and changed:
        j['frame_total'] = sum(a['frame_count'] for a in j['actions'].values())
        save_json(bid, j)


def run_encode(bid, q):
    j = load_json(bid)
    if j.get('encoded'):
        print(f'encode {bid}: already {j["encoded"]}')
        return
    before = after = 0
    for act, A in j['actions'].items():
        p = os.path.join(DIR, os.path.basename(A['path']))
        before += os.path.getsize(p)
        im = Image.open(p).convert('RGBA')
        im.load()
        im.save(p, 'WEBP', quality=q, method=6, alpha_quality=100, exact=False)
        after += os.path.getsize(p)
    j['encoded'] = f'lossy-q{q}-alpha100'
    save_json(bid, j)
    print(f'encode {bid}: {before / 1e6:.2f}MB -> {after / 1e6:.2f}MB')


def main():
    if len(sys.argv) < 3 or sys.argv[1] not in ('lines', 'edges', 'feather', 'defringe', 'fit', 'encode', 'recut'):
        print(__doc__ or open(__file__, encoding='utf-8').read().split('import os')[0])
        sys.exit(1)
    arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
    mode = sys.argv[1]
    dry = '--dry' in sys.argv
    only = parse_only(arg('--only', None))
    for bid in boss_ids(sys.argv[2]):
        if mode == 'fit':
            run_fit(bid, dry)
        elif mode == 'recut':
            run_recut(bid, dry, only)
        elif mode == 'encode':
            run_encode(bid, int(arg('--q', 90)))
        else:
            run_pixels(mode, bid, dry, only, int(arg('--px', 12)) if mode == 'feather' else int(arg('--max', 2500)),
                       int(arg('--band', 3)), int(arg('--min', 14)))


if __name__ == '__main__':
    main()
