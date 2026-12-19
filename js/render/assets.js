// =============================================================
// 画像素材レジストリ
//   assets/manifest.json（tools/build-asset-manifest.mjs が自動生成）に登録された画像を
//   ゲーム内 ID で引いて読み込む。未登録・未読み込みなら null を返し、呼び出し側は
//   手続き描画へフォールバックする。画像は使う画面に入ったときだけ読み込む（起動時に一括で読まない）。
//
//   キー（カテゴリ/ID）                         内容
//   ── 戦闘（ドット絵） ──
//     bchar/{キャラID}        戦闘キャラ（武器込みの 1 枚絵）
//     bmon/{敵ID}             通常モンスター
//     bboss/{ボスID}          既存ボス（kingSlime / wolfKing / treeKing）
//     belite|bgiant|bhidden/{仮ID}  将来用のエリート・巨大ボス・隠しボス
//     bweapon/{装備ID}        武器（戦闘 HUD・エフェクト用）
//     prop/{名前}             地形・障害物・建物・ギミック（80 種）
//     fx/{名前}               エフェクト静止画（100 種）
//     ground/{ワールドID}     戦闘用の地面テクスチャ（dim＝明るい世界を暗くする量）
//     banim/{キャラID}_{anim}  正式アニメーション（横並びの正方形コマ。あれば静止画より優先）
//     manim/{敵ID}_{動作}      敵の正式アニメーション（js/data/monsterMotions.js。動作は MONSTER_ACTS の 12 種）
//     fxsheet/{名前}          エフェクトのアニメーション（将来用）
//   ── UI（高品質イラスト） ──
//     portrait/{キャラID}  chibi/{キャラID}  card/{キャラID}  cutin/{キャラID}
//     iequip/{装備ID}  imon/{敵ID}  iboss/{ボスID}  ielite|igiant|ihidden/{仮ID}
//     worldsel/{ワールドID}（ステージ選択・ロード・開始画面の背景）
//     bg/{画面名}  gacha/{名前}  item/{名前}  uiicon/{名前}  title/{名前}（将来用）
// =============================================================

export const ANIMS = ['idle', 'walk', 'run', 'dash', 'dodge', 'attack', 'combo', 'cast', 'summon', 'ult', 'hurt', 'death', 'victory', 'awaken'];
/** 戦闘中のアニメーションに素材が無いときの代わり（左から順に探す） */
export const ANIM_FALLBACK = {
  idle: ['idle'], walk: ['walk', 'run', 'idle'], run: ['run', 'walk', 'idle'], dash: ['dash', 'dodge', 'run', 'walk'],
  dodge: ['dodge', 'dash'], attack: ['attack'], combo: ['combo', 'attack'], cast: ['cast', 'attack'],
  summon: ['summon', 'cast', 'attack'], ult: ['ult', 'cast', 'attack'], hurt: ['hurt', 'idle'], death: ['death', 'hurt'],
  victory: ['victory', 'idle'], awaken: ['awaken', 'ult', 'victory', 'idle'],
};

let manifest = { entries: {} };
let enabled = true;
const images = new Map(); // key -> { img, state: 'loading'|'ok'|'error', entry }
const scaled = new Map(); // key@size -> canvas
const listeners = new Set();
let canvasBytes = 0;
const CANVAS_BUDGET = 48 * 1024 * 1024; // 縮小キャッシュの上限（端末メモリ保護）

/** 起動時に 1 回読み込む。失敗しても（ファイルがなくても）空のマニフェストで続行。 */
export async function loadAssetManifest(url = 'assets/manifest.json') {
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    if (r.ok) {
      const m = await r.json();
      if (m && m.entries && typeof m.entries === 'object') manifest = m;
    }
  } catch (e) { /* オフライン・ファイルなし */ }
  return manifest;
}
/** テスト・設定用：素材の使用を切り替える */
export function setAssetsEnabled(v) { enabled = !!v; clearScaled(); listeners.forEach((f) => f()); }
export function assetsEnabled() { return enabled; }
/** 素材の読み込み完了時に呼ばれる（キャッシュ再生成用） */
export function onAssetsChanged(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function assetEntry(cat, id) {
  if (!enabled || id === null || id === undefined || id === '') return null;
  return manifest.entries[cat + '/' + id] || null;
}
export function hasAsset(cat, id) { return !!assetEntry(cat, id); }
export function assetURL(cat, id) {
  const e = assetEntry(cat, id);
  return e ? 'assets/' + e.f : null;
}
/** CSS の url() 用（スタイルシート基準で解決されないよう、ページ基準の絶対 URL にする） */
export function assetCssUrl(cat, id) {
  const u = assetURL(cat, id);
  if (!u) return null;
  const base = typeof document !== 'undefined' ? document.baseURI : 'http://localhost/';
  return 'url("' + new URL(u, base).href + '")';
}
export function assetCount(cat) {
  let n = 0;
  for (const k in manifest.entries) if (!cat || k.startsWith(cat + '/')) n++;
  return n;
}
/** そのカテゴリで、ID が prefix で始まる登録済みの素材の ID（巨大ボスの動作の一覧など） */
export function assetIds(cat, prefix = '') {
  const out = [], pre = cat + '/' + prefix;
  for (const k in manifest.entries) if (k.startsWith(pre)) out.push(k.slice(cat.length + 1));
  return out;
}
/** その素材の画像が読み込み済みか（読み込みは始めない。テスト・メモリ確認用） */
export function assetLoaded(cat, id) { const r = images.get(cat + '/' + id); return !!r && r.state === 'ok'; }
/** 読み込み中・読み込み済みとして保持している画像の数（カテゴリ別。テスト・メモリ確認用） */
export function heldAssetCount(cat) { let n = 0; images.forEach((r, k) => { if (k.startsWith(cat + '/')) n++; }); return n; }
/** 読み込み済みの画像の数（設定画面・テスト用） */
export function loadedAssetCount() { let n = 0; images.forEach((r) => { if (r.state === 'ok') n++; }); return n; }

/**
 * 読み込み済みの <img> を返す。未読み込みなら読み込みを開始して null。
 * 読み込み完了時に onAssetsChanged のリスナーへ通知する。
 */
export function assetImage(cat, id) {
  const e = assetEntry(cat, id);
  if (!e) return null;
  const key = cat + '/' + id;
  let rec = images.get(key);
  if (!rec) {
    const img = new Image();
    img.decoding = 'async';
    rec = { img, state: 'loading', entry: e };
    images.set(key, rec);
    img.onload = () => { rec.state = 'ok'; listeners.forEach((f) => f(key)); };
    img.onerror = () => { rec.state = 'error'; };
    img.src = 'assets/' + e.f;
  }
  return rec.state === 'ok' ? rec.img : null;
}
/** 複数の素材を先読みする（戦闘開始前など）。最大 timeout ms 待つ。 */
export function preloadAssets(list, timeout = 2500) {
  const ps = [];
  for (const [cat, id] of list) {
    const e = assetEntry(cat, id);
    if (!e) continue;
    assetImage(cat, id);
    const rec = images.get(cat + '/' + id);
    if (rec.state === 'loading') ps.push(new Promise((res) => { rec.img.addEventListener('load', res, { once: true }); rec.img.addEventListener('error', res, { once: true }); }));
  }
  if (!ps.length) return Promise.resolve();
  return Promise.race([Promise.all(ps), new Promise((r) => setTimeout(r, timeout))]);
}

function clearScaled() { scaled.clear(); canvasBytes = 0; }
/**
 * そのカテゴリのうち keep（ID の集合）に無い素材の画像と縮小キャッシュを手放す（端末メモリの節約）。
 *   戦闘開始時に、このステージに出ないモンスターのアニメーションを手放すのに使う。必要になればまた読み込まれる
 */
export function releaseAssets(cat, keep) {
  const pre = cat + '/';
  let n = 0;
  for (const k of [...images.keys()]) if (k.startsWith(pre) && !keep.has(k.slice(pre.length))) { images.delete(k); n++; }
  for (const k of [...scaled.keys()]) {
    if (!k.startsWith(pre)) continue;
    const rest = k.slice(pre.length);
    const cut = rest.search(/[#@]/);
    if (keep.has(cut < 0 ? rest : rest.slice(0, cut))) continue;
    const c = scaled.get(k);
    canvasBytes -= c.width * c.height * 4;
    scaled.delete(k);
  }
  return n;
}
function remember(key, c) {
  scaled.set(key, c);
  canvasBytes += c.width * c.height * 4;
  while ((scaled.size > 900 || canvasBytes > CANVAS_BUDGET) && scaled.size > 1) {
    const k = scaled.keys().next().value;
    const old = scaled.get(k);
    canvasBytes -= old.width * old.height * 4;
    scaled.delete(k);
  }
}
function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

/**
 * 画像の 1 コマを指定サイズへ拡縮したキャンバス。
 *   ドット絵（px）は「拡大＝最近傍（ぼかさない）」「縮小＝半分ずつ段階的に高品質縮小」で、
 *   元画像のドットを潰したり滲ませたりしないようにする。毎フレームの大きな画像の拡縮描画も避けられる。
 */
function scaleFrame(img, sx, sy, sw, sh, w, h, pixel) {
  if (pixel && w >= sw) {
    const k = w / sw, n = Math.round(k);
    const c = newCanvas(w, h), g = c.getContext('2d');
    if (Math.abs(k - n) < 0.03 || k >= 4) { // ほぼ整数倍：そのまま最近傍で拡大
      g.imageSmoothingEnabled = false;
      g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      return c;
    }
    // 整数倍でない拡大（例 1.3 倍）：最近傍だとドットの幅が不揃いになるので、
    // 整数倍まで最近傍で拡大してから目標の大きさへ高品質に縮める（輪郭はくっきり、ドット幅は均一）
    const m = Math.ceil(k);
    const t = newCanvas(Math.round(sw * m), Math.round(sh * m)), tg = t.getContext('2d');
    tg.imageSmoothingEnabled = false;
    tg.drawImage(img, sx, sy, sw, sh, 0, 0, t.width, t.height);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(t, 0, 0, w, h);
    return c;
  }
  // 段階縮小（1 回で 1/2 未満にしない）
  let src = img, cx = sx, cy = sy, cw = sw, ch = sh;
  while (cw / 2 >= w * 1.02 && ch / 2 >= h * 1.02) {
    const nw = Math.round(cw / 2), nh = Math.round(ch / 2);
    const t = newCanvas(nw, nh), tg = t.getContext('2d');
    tg.imageSmoothingEnabled = true; tg.imageSmoothingQuality = 'high';
    tg.drawImage(src, cx, cy, cw, ch, 0, 0, nw, nh);
    src = t; cx = 0; cy = 0; cw = nw; ch = nh;
  }
  const c = newCanvas(w, h), g = c.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, cx, cy, cw, ch, 0, 0, w, h);
  return c;
}

/**
 * 指定の高さ（px）に拡縮したキャンバスを返す。
 * frame を指定すると横並びアニメーションの 1 コマを切り出す。
 */
export function assetCanvas(cat, id, targetH, frame = 0) {
  const img = assetImage(cat, id);
  if (!img) return null;
  const e = images.get(cat + '/' + id).entry;
  const frames = e.frames || 1;
  const h = Math.max(4, Math.round(targetH));
  const key = cat + '/' + id + '@' + h + '#' + frame;
  let c = scaled.get(key);
  if (c) return c;
  const fw = img.naturalWidth / frames, fh = img.naturalHeight;
  const w = Math.max(1, Math.round(fw * h / fh));
  c = scaleFrame(img, fw * (frame % frames), 0, fw, fh, w, h, !!e.px);
  remember(key, c);
  return c;
}
export function assetFrames(cat, id) { const e = assetEntry(cat, id); return e ? e.frames || 1 : 0; }
/** 画像の縦横比（幅 / 高さ、1 コマ分）。未登録は 0 */
export function assetAspect(cat, id) { const e = assetEntry(cat, id); return e ? (e.w / (e.frames || 1)) / e.h : 0; }

/** キャラクターのアニメーション素材（{charId}_{anim}）があればそのコマ数 */
export function charAnimFrames(charId, anim) { return assetFrames('banim', charId + '_' + anim); }
/** そのキャラに正式アニメーション（少なくとも待機か走行）があるか */
export function hasCharAnims(charId) { return !!(charAnimFrames(charId, 'idle') || charAnimFrames(charId, 'run')); }
/**
 * 戦闘中の動作名 → 実際に使うシート（ANIM_FALLBACK の順に探す）。{ name, n } か null。
 * 例：リオには summon が無いので cast を使う。
 */
export function resolveCharAnim(charId, anim) {
  for (const a of ANIM_FALLBACK[anim] || [anim]) {
    const n = charAnimFrames(charId, a);
    if (n) { const e = assetEntry('banim', charId + '_' + a); return { name: a, n, ms: (e && e.ms) || 0 }; }
  }
  return null;
}
/**
 * シート（動作）ごとの素材の向き（1＝右向き、-1＝左向き）。提供素材は動作によって向きが違うことがあるので、
 * 反転はシートごとに決める（js/data/charMotions.js の facing / faces → マニフェストの face）
 */
export function charSheetFace(charId, sheet) {
  const e = assetEntry('banim', charId + '_' + sheet);
  return e && e.face ? e.face : 1;
}
/**
 * 正式アニメーションのキャラ共通の情報。全シートで同じ値（コマの大きさ・足元・向き・身長）を使うので、
 * 動作が切り替わっても大きさ・足元の位置が変わらない。
 *   face … 素材の向き（1＝右向き、-1＝左向き）  bh … コマ内の身長 px（無ければコマの高さの 77%）
 */
export function charAnimInfo(charId) {
  const e = assetEntry('banim', charId + '_idle') || assetEntry('banim', charId + '_run');
  if (!e) return null;
  const fh = e.fh || e.h, fw = e.fw || e.w / (e.frames || 1);
  return { face: e.face || 1, bh: e.bh || fh * 0.77, fh, fw, ax: e.ax !== undefined ? e.ax : fw / 2, ay: e.ay !== undefined ? e.ay : fh };
}

/**
 * シートの各コマで、透明でない範囲（余白を除いた矩形）を求める。読み込み後に 1 回だけ。
 * コマの拡縮・キャッシュはこの範囲だけで行う（メモリと描画量を半分ほどに減らせる）。
 */
function frameBoxes(rec) {
  if (rec.boxes) return rec.boxes;
  const e = rec.entry, img = rec.img, n = e.frames || 1;
  const fw = e.fw || Math.floor(img.naturalWidth / n), fh = e.fh || img.naturalHeight;
  const boxes = [];
  try {
    const W = img.naturalWidth, H = img.naturalHeight;
    const c = newCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, W, H).data;
    for (let i = 0; i < n; i++) {
      let x0 = fw, y0 = fh, x1 = -1, y1 = -1;
      for (let y = 0; y < fh; y++) {
        const row = y * W + i * fw;
        for (let x = 0; x < fw; x++) {
          if (d[(row + x) * 4 + 3] > 4) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
      }
      if (x1 < 0) boxes.push([0, 0, fw, fh]);
      else {
        x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(fw - 1, x1 + 1); y1 = Math.min(fh - 1, y1 + 1);
        boxes.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1]);
      }
    }
  } catch (err) { // 読み取れない環境ではコマ全体を使う
    boxes.length = 0;
    for (let i = 0; i < n; i++) boxes.push([0, 0, fw, fh]);
  }
  rec.boxes = boxes;
  return boxes;
}

/**
 * 正式アニメーションの 1 コマの中で、いちばん大きい「明るい暖色の塊」の中心（杖の先の炎など）。
 *   { x, y, n }（コマ内の px と画素数）か null。見た目の演出（発射の光・弾の出る位置）だけに使い、判定には使わない。
 *   必要になったコマだけ一度だけ調べて覚える（1 コマ 128×128 の読み取り）。
 */
export function animHotspot(cat, id, frame) {
  const img = assetImage(cat, id);
  if (!img) return null;
  const rec = images.get(cat + '/' + id), e = rec.entry;
  const n = e.frames || 1, f = ((frame % n) + n) % n;
  const H = rec.hot || (rec.hot = new Array(n));
  if (H[f] !== undefined) return H[f];
  const fw = e.fw || Math.floor(img.naturalWidth / n), fh = e.fh || img.naturalHeight;
  let res = null;
  try {
    const c = newCanvas(fw, fh), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, fw * f, 0, fw, fh, 0, 0, fw, fh);
    const d = g.getImageData(0, 0, fw, fh).data;
    const hot = new Uint8Array(fw * fh);
    for (let i = 0; i < fw * fh; i++) {
      const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2], a = d[i * 4 + 3];
      if (a > 180 && r > 225 && gg > 120 && b < 150 && r - b > 110) hot[i] = 1;
    }
    // 8 近傍でつながった塊のうち最大のもの
    const stack = [];
    let best = 0, bx = 0, by = 0;
    for (let s = 0; s < hot.length; s++) {
      if (hot[s] !== 1) continue;
      hot[s] = 2; stack.push(s);
      let cnt = 0, sx = 0, sy = 0;
      while (stack.length) {
        const q = stack.pop(), x = q % fw, y = (q - x) / fw;
        cnt++; sx += x; sy += y;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= fh) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= fw) continue;
            const t = yy * fw + xx;
            if (hot[t] === 1) { hot[t] = 2; stack.push(t); }
          }
        }
      }
      if (cnt > best) { best = cnt; bx = sx / cnt; by = sy / cnt; }
    }
    if (best >= 12) res = { x: bx, y: by, n: best };
  } catch (err) { res = null; }
  H[f] = res;
  return res;
}

/**
 * 巨大ボス用：1 コマの元画像の範囲（拡縮キャッシュを作らず、元の画像から直接描くため）。未読み込みなら null。
 *   { img, sx, sy, sw, sh, ox, oy }：sx..sh＝シート内の透明でない範囲、ox/oy＝範囲の左上から見た足元の基準点の位置（元 px）
 *   巨大ボスは画面の大きな面積を占め、コマを画面の解像度で覚えると端末のメモリを圧迫するので、毎回元の画像から拡大して描く
 */
export function animFrameRect(cat, id, frame) {
  const img = assetImage(cat, id);
  if (!img) return null;
  const rec = images.get(cat + '/' + id), e = rec.entry;
  const n = e.frames || 1, f = ((frame % n) + n) % n;
  const fw = e.fw || Math.floor(img.naturalWidth / n), fh = e.fh || img.naturalHeight;
  const R = rec.rects || (rec.rects = new Array(n));
  if (R[f]) return R[f];
  const [bx, by, bw, bh] = frameBoxes(rec)[f];
  const ax = e.ax !== undefined ? e.ax : fw / 2, ay = e.ay !== undefined ? e.ay : fh;
  R[f] = { img, sx: fw * f + bx, sy: by, sw: bw, sh: bh, ox: ax - bx, oy: ay - by };
  return R[f];
}

/**
 * 正式アニメーションの 1 コマをスプライト（{ c, w, h, ax, ay }）として返す。未読み込みなら null。
 *   wpp   … 元画像 1px あたりのワールド単位（キャラ共通。動作が変わっても大きさが変わらない）
 *   scale … 画面の拡大率。キャンバスの 1px が画面の 1 ピクセルになるように拡縮してキャッシュする
 *   足元の基準点（manifest の ax, ay ＝ 提供 JSON の anchor_px）がスプライトの基準点になる。
 */
export function animFrameSprite(cat, id, frame, wpp, scale) {
  const img = assetImage(cat, id);
  if (!img) return null;
  const rec = images.get(cat + '/' + id), e = rec.entry;
  const n = e.frames || 1, f = ((frame % n) + n) % n;
  const fw = e.fw || Math.floor(img.naturalWidth / n), fh = e.fh || img.naturalHeight;
  const k = Math.max(0.1, Math.round(wpp * scale * 50) / 50); // 画面 px / 元 px（0.02 刻みでキャッシュの種類を抑える）
  const key = cat + '/' + id + '#' + f + '@' + k;
  const [bx, by, bw, bh] = frameBoxes(rec)[f];
  let c = scaled.get(key);
  if (!c) {
    c = scaleFrame(img, fw * f + bx, by, bw, bh, Math.max(1, Math.round(bw * k)), Math.max(1, Math.round(bh * k)), !!e.px);
    remember(key, c);
  }
  let sp = spriteRecs.get(c);
  if (!sp) {
    const ax = e.ax !== undefined ? e.ax : fw / 2, ay = e.ay !== undefined ? e.ay : fh;
    const sx = c.width / bw, sy = c.height / bh, u = 1 / scale;
    sp = { c, w: c.width * u, h: c.height * u, ax: Math.round((ax - bx) * sx) * u, ay: Math.round((ay - by) * sy) * u };
    spriteRecs.set(c, sp);
  }
  return sp;
}

/**
 * 戦闘用：素材をスプライト（{ c, w, h, ax, ay }。renderer.drawSprite で描ける形）として返す。
 *   worldH … ワールド座標での高さ。scale … 画面の拡大率
 *   anchorY … 足元の位置（0 = 上端、1 = 下端）。未読み込み・未登録なら null。
 */
const spriteRecs = new WeakMap();
export function assetSprite(cat, id, worldH, scale, frame = 0, anchorY = 1) {
  // 拡縮後のピクセル数を 2px 単位に丸めてキャッシュの種類を抑える
  const px = Math.max(4, Math.round(worldH * scale / 2) * 2);
  const c = assetCanvas(cat, id, px, frame);
  if (!c) return null;
  let sp = spriteRecs.get(c);
  if (!sp) {
    const k = worldH / c.height;
    const w = c.width * k, h = worldH;
    sp = { c, w, h, ax: w / 2, ay: h * anchorY };
    spriteRecs.set(c, sp);
  }
  return sp;
}
/** 長辺を worldSize に合わせたスプライト（横長のコウモリ・竜なども同じ基準で大きさを揃える） */
export function assetSpriteFit(cat, id, worldSize, scale, frame = 0, anchorY = 1) {
  const ar = assetAspect(cat, id);
  if (!ar) return null;
  return assetSprite(cat, id, ar > 1 ? worldSize / ar : worldSize, scale, frame, anchorY);
}

/** 色を重ねた版（被弾の白フラッシュ・激昂の赤など）。元スプライトごとにキャッシュ */
const tintRecs = new WeakMap();
export function tintedSprite(sp, color, alpha) {
  let m = tintRecs.get(sp.c);
  if (!m) { m = new Map(); tintRecs.set(sp.c, m); }
  const k = color + alpha;
  let t = m.get(k);
  if (t) return t;
  const c = newCanvas(sp.c.width, sp.c.height), g = c.getContext('2d');
  g.drawImage(sp.c, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  t = { c, w: sp.w, h: sp.h, ax: sp.ax, ay: sp.ay };
  m.set(k, t);
  return t;
}
/**
 * 縁取り版（1 デバイスピクセルの暗い輪郭を付ける）。にぎやかな地面の上でもキャラ・敵が埋もれないようにする。
 *   画像そのものは描き変えず、外側に輪郭を足すだけ。拡縮済みキャンバスごとに 1 回だけ作る。
 */
const outlineRecs = new WeakMap();
export function outlinedSprite(sp, color = 'rgba(10,6,20,0.9)') {
  let o = outlineRecs.get(sp.c);
  if (o) return o;
  const W = sp.c.width, H = sp.c.height;
  const c = newCanvas(W + 2, H + 2), g = c.getContext('2d');
  // 影絵は一時的な作業用キャンバスで作る（コマ数の多い正式アニメでもキャッシュが増えないように）
  const sil = scratchSilhouette(sp.c, color);
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(sil, dx, dy);
  g.drawImage(sp.c, 1, 1);
  const k = sp.w / W;
  o = { c, w: sp.w + 2 * k, h: sp.h + 2 * k, ax: sp.ax + k, ay: sp.ay + k };
  outlineRecs.set(sp.c, o);
  return o;
}
let scratch = null;
function scratchSilhouette(src, color) {
  if (!scratch || scratch.width < src.width || scratch.height < src.height) scratch = newCanvas(Math.max(src.width, scratch ? scratch.width : 0), Math.max(src.height, scratch ? scratch.height : 0));
  const g = scratch.getContext('2d');
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.clearRect(0, 0, scratch.width, scratch.height);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, src.width, src.height);
  g.globalCompositeOperation = 'source-over';
  return scratch;
}
/** 影絵（足元の影・残像用の単色シルエット） */
export function silhouetteOf(sp, color) { return tintedSprite(sp, color, 1); }

/**
 * キャラクターの戦闘用 1 枚絵（bchar）。[sprite, key, false] か null。
 *   正式アニメーション（banim）は renderer が heroAnimator.js ＋ animFrameSprite で描く（全コマを時間・距離で再生）。
 *   ここはシートが無い／読み込めないときの代わり（静止画＋motion.js の仮アニメーション）。
 */
export function heroAssetSprite(charId, anim, frame, worldH, scale) {
  if (!enabled) return null;
  const sp = assetSprite('bchar', charId, worldH, scale, 0, 1);
  return sp ? [sp, 'bchar/' + charId, false] : null;
}
