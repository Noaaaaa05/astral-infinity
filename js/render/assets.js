// =============================================================
// 画像素材レジストリ
//   assets/manifest.json（tools/build-asset-manifest.mjs が自動生成）に登録された画像を
//   ゲーム内 ID と対応付けて読み込む。未登録の場合は null を返し、呼び出し側は
//   プロシージャル描画へフォールバックする。
//
//   カテゴリ（フォルダ → キー）
//     characters/portraits/{charId}   portrait  ガチャ・ホーム・詳細の全身イラスト（縦長）
//     characters/icons/{charId}       icon      一覧用アイコン（正方形・胸から上）
//     characters/sprites/{charId}     sprite    戦闘用（背景透過・足元が画像下端中央）
//     characters/animations/{charId}_{anim}  anim  横並びのアニメーション（正方形コマ × N）
//     characters/cutins/{charId}      cutin     必殺技カットイン（横長）
//     weapons/{equipId}               weapon    武器アイコン（背景透過・正方形）
//     equipment/{equipId}             equip     防具・装飾アイコン
//     monsters/{enemyId}              monster   通常モンスター（背景透過）
//     bosses/{bossId}                 boss      ボス（背景透過）
//     backgrounds/{name}              bg        タイトル・ホーム・ガチャなどの背景
//     tiles/{theme}_{part}            tile      戦闘フィールドの地面・装飾
//     effects/{name}                  effect    エフェクト画像
//     icons/{name}                    uiicon    UI アイコン
//     gacha/{name}                    gacha     ガチャバナー等
// =============================================================

export const ASSET_DIRS = {
  'characters/portraits': 'portrait',
  'characters/icons': 'icon',
  'characters/sprites': 'sprite',
  'characters/animations': 'anim',
  'characters/cutins': 'cutin',
  weapons: 'weapon',
  equipment: 'equip',
  monsters: 'monster',
  bosses: 'boss',
  backgrounds: 'bg',
  tiles: 'tile',
  effects: 'effect',
  icons: 'uiicon',
  gacha: 'gacha',
};
export const ANIMS = ['idle', 'walk', 'attack', 'dash', 'hurt', 'death'];

let manifest = { entries: {} };
let enabled = true;
const images = new Map(); // key -> { img, state: 'loading'|'ok'|'error', cbs: [] }
const scaled = new Map(); // key@size -> canvas
const listeners = new Set();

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
export function setAssetsEnabled(v) { enabled = !!v; scaled.clear(); listeners.forEach((f) => f()); }
export function assetsEnabled() { return enabled; }
/** 素材の読み込み完了時に呼ばれる（キャッシュ再生成用） */
export function onAssetsChanged(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function assetEntry(cat, id) {
  if (!enabled || !id) return null;
  return manifest.entries[cat + '/' + id] || null;
}
export function hasAsset(cat, id) { return !!assetEntry(cat, id); }
export function assetURL(cat, id) {
  const e = assetEntry(cat, id);
  return e ? 'assets/' + e.f : null;
}
export function assetCount(cat) {
  let n = 0;
  for (const k in manifest.entries) if (!cat || k.startsWith(cat + '/')) n++;
  return n;
}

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

/**
 * 指定の高さ（px）に縮小したキャンバスを返す（毎フレームの大きな画像の縮小描画を避ける）。
 * frame / frames を指定すると横並びアニメーションの 1 コマを切り出す。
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
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, fw * (frame % frames), 0, fw, fh, 0, 0, w, h);
  scaled.set(key, c);
  if (scaled.size > 600) scaled.delete(scaled.keys().next().value);
  return c;
}
export function assetFrames(cat, id) { const e = assetEntry(cat, id); return e ? e.frames || 1 : 0; }

/** キャラクターのアニメーション素材（{charId}_{anim}）があればそのコマ数 */
export function charAnimFrames(charId, anim) { return assetFrames('anim', charId + '_' + anim); }
