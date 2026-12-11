// =============================================================
// キャラごとの戦闘モーション（正式アニメーション）の定義
//   素材：assets/battle/animations/{キャラID}_{動作}.webp と {キャラID}.motion.json（コマ数・基準点）
//   ここには「素材だけでは決まらないこと」をキャラごとに書く。修正版の素材を受け取ったときは、
//   素材を置き換えてこの表の該当キャラを書き換え、node tools/build-asset-manifest.mjs を実行するだけでよい。
//
//   status  … 'ready'＝戦闘で使う / 'pending'＝修正版待ち（素材があっても読み込まず、出撃もできない）
//   facing  … 素材の向き（'left'＝左向きに描かれている / 'right'＝右向き）。ゲームは進む向き・狙う向きに合わせて反転する
//   faces   … 動作ごとに向きが違うとき、その動作だけの向き（例：走りは左向き、弓を射るのは右向き）
//   bodyPx  … 待機 1 コマ目の頭頂（武器・帽子を含む）から足元の基準点までの高さ px。戦闘用 1 枚絵と同じ大きさで表示する基準
//   note    … 確認したこと・注意点
//
//   動作と攻撃の合わせ方（再生設定）は js/render/heroAnimator.js の motionProfileFor が決める
//   （リオ＝剣士、ミナ＝魔術師の専用設定。ほかのキャラは初期武器の種類から近接・射撃・常駐型を選ぶ）。
// =============================================================

/** 戦闘モーションの 12 動作（提供素材の動作名） */
export const MOTION_ACTS = ['idle', 'walk', 'run', 'attack', 'combo', 'cast', 'dodge', 'dash', 'ult', 'hurt', 'death', 'victory'];

const R = 'right', L = 'left';

export const CHAR_MOTIONS = {
  // ---- 実装済み（専用の再生設定） ----
  n_lio: { status: 'ready', facing: L, bodyPx: 99, note: '待機 1 コマ目：頭頂 y=17、足元 y=116' },
  n_mina: { status: 'ready', facing: L, bodyPx: 99, note: '待機 1 コマ目：帽子の先 y=17、足元 y=116（戦闘用 1 枚絵と同じく帽子込みの高さ）' },

  // ---- 完成済み 21 体（提供 ZIP A/B。動作ごとの向きは全コマを目視で確認） ----
  n_kuro: { status: 'ready', facing: L, bodyPx: 96, note: '全動作が左向き。連続攻撃は 9 コマ' },
  n_tetra: { status: 'ready', facing: L, faces: { attack: R, combo: R, ult: R }, bodyPx: 100, note: '移動・回避は左向き、弓を射る動作は右向き' },
  n_pomu: { status: 'ready', facing: R, bodyPx: 96, note: '精霊が周りを飛ぶ' },
  r_seira: { status: 'ready', facing: L, faces: { attack: R, combo: R, dodge: R, dash: R }, bodyPx: 109, note: '歩き・走り・被弾は左向き、槍の突き・回避・ダッシュは右向き' },
  r_dante: { status: 'ready', facing: R, faces: { dodge: L, dash: L, hurt: L, death: L }, bodyPx: 102, note: '回避・ダッシュ・被弾・死亡だけ左向き' },
  r_yuki: { status: 'ready', facing: R, bodyPx: 93 },
  r_fei: { status: 'ready', facing: L, bodyPx: 98 },
  r_bolg: { status: 'ready', facing: L, bodyPx: 98 },
  sr_aria: { status: 'ready', facing: R, bodyPx: 103 },
  sr_gale: { status: 'ready', facing: R, bodyPx: 106 },
  sr_nox: { status: 'ready', facing: R, bodyPx: 96, note: '灰色の背景を自動で除去した素材' },
  sr_mel: { status: 'ready', facing: R, bodyPx: 91 },
  sr_kaito: { status: 'ready', facing: R, faces: { dodge: L }, bodyPx: 100, note: '回避（転がり）だけ左向き' },
  ssr_lucia: { status: 'ready', facing: L, faces: { combo: R, dash: R }, bodyPx: 90, note: '走り・通常攻撃・被弾は左向き、連続攻撃（光の矢）・ダッシュは右向き' },
  ssr_vald: { status: 'ready', facing: R, bodyPx: 104 },
  ssr_sylph: { status: 'ready', facing: L, faces: { attack: R, combo: R, ult: R }, bodyPx: 96, note: '移動・回避は左向き、弓を射る動作は右向き' },
  ssr_ignis: { status: 'ready', facing: R, bodyPx: 99 },
  ur_chronoa: { status: 'ready', facing: L, bodyPx: 100, note: '被弾 3・4 コマ目の右端に隣のコマの切れ端が少し残る' },
  ur_raizel: { status: 'ready', facing: L, bodyPx: 95, note: '必殺技 2〜4 コマ目に小さな切れ端が残る' },
  ur_noir: { status: 'ready', facing: L, bodyPx: 89 },
  gr_arcadia: { status: 'ready', facing: R, bodyPx: 96, note: '必殺技の中盤は光でほぼ覆われる（素材のまま）' },

  // ---- 修正版待ち（今回は導入しない。戦闘には出さない） ----
  n_garo: { status: 'pending', note: '修正予定（提供素材 A：12 動作・被弾は 3 コマ）' },
  r_zeke: { status: 'pending', note: '修正予定（提供素材 A：必殺技が除外され 11 動作）' },
  sr_rin: { status: 'pending', note: '修正予定（提供素材 A：必殺技が除外され 11 動作）' },
  ssr_glacies: { status: 'pending', note: '修正予定（提供素材 B：必殺技が除外され 11 動作）' },
  lr_seraphina: { status: 'pending', note: '修正予定（提供素材 B：12 動作・必殺技は 10 コマ）' },
  lr_abyss: { status: 'pending', note: '修正予定（提供素材 B：必殺技が除外され 11 動作）' },
  mr_zenova: { status: 'pending', note: '修正予定（提供素材 B：必殺技が除外され 11 動作）' },
  ex_voidzero: { status: 'pending', note: '修正予定（提供素材 B：詠唱・回避・必殺技・死亡が除外され 8 動作）' },
};

/** 修正版待ち（モーション未導入）か */
export function motionPending(charId) {
  const m = CHAR_MOTIONS[charId];
  return !!m && m.status === 'pending';
}
/** 戦闘に出せるか（修正版待ちのキャラは出撃できない。表に無いキャラは従来どおり出せる） */
export function isDeployable(charId) { return !motionPending(charId); }
/** 修正版待ちのキャラ ID の一覧 */
export const PENDING_MOTION_IDS = Object.keys(CHAR_MOTIONS).filter((id) => CHAR_MOTIONS[id].status === 'pending');
/** 素材の向き（動作ごと）。'left' | 'right' */
export function motionFacing(charId, act) {
  const m = CHAR_MOTIONS[charId];
  if (!m) return null;
  return (m.faces && m.faces[act]) || m.facing || null;
}
