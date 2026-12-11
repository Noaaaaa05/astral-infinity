// =============================================================
// 提供素材（assets/_source/manifest.json の仮 ID）→ ゲーム内 ID の対応表
//   node tools/build-asset-manifest.mjs がこの表を読み、assets/manifest.json を作る。
//   ・ゲーム内 ID は変更しない（素材側を合わせる）
//   ・ゲームに存在しない敵・ボスは「将来用」として仮 ID のまま登録し、既存の敵へ無理に割り当てない
//   ・対応を変えたいときはこのファイルだけを編集する（戦闘モーションのキャラごとの定義は js/data/charMotions.js）
// =============================================================
import { CHAR_MOTIONS } from '../js/data/charMotions.js';

/** キャラクター（提供素材の 1〜31 番 ＝ ゲームのキャラクター一覧の順） */
export const CHAR_SLOTS = [
  'n_lio', 'n_mina', 'n_kuro', 'n_tetra', 'n_garo', 'n_pomu', 'r_seira', 'r_dante',
  'r_yuki', 'r_zeke', 'r_fei', 'r_bolg', 'sr_aria', 'sr_gale', 'sr_nox', 'sr_rin',
  'sr_mel', 'sr_kaito', 'ssr_lucia', 'ssr_vald', 'ssr_sylph', 'ssr_ignis', 'ssr_glacies', 'ur_chronoa',
  'ur_raizel', 'ur_noir', 'lr_seraphina', 'lr_abyss', 'mr_zenova', 'gr_arcadia', 'ex_voidzero',
];

/** 通常モンスター（仮 ID → 敵 ID）。提供素材の 1〜16 番は ENEMIES の定義順と一致 */
export const MONSTER_MAP = {
  slime: 'slime', bat: 'bat', goblin: 'goblin', mushroom: 'mushroom', boar: 'boar',
  skeleton_archer: 'archer', wraith: 'wisp', treant: 'treant', lava_beetle: 'bomber', goblin_mage: 'caster',
  mana_jelly: 'jelly', crystal_slime: 'slimelet', ice_wolf: 'wolf', treasure_goblin: 'goldgob',
  gold_slime: 'minislime', demon_dragon: 'thornbat',
};

/**
 * 既存ボス（ゲーム内 ID → 使う素材）。見た目と設定が一致するものだけを割り当てる。
 *   witch（茨の魔女）・mimic（強欲の宝箱）は該当する素材が無いため割り当てない（手続き描画のまま）。
 */
export const BOSS_MAP = {
  kingSlime: { battle: 'battle/monsters/gold_slime', illust: 'illustrations/monsters/gold_slime', why: '王冠の黄金スライム＝キングジェリー' },
  wolfKing: { battle: 'battle/elites/frost_werewolf', illust: 'illustrations/elites/frost_werewolf', why: '氷の人狼＝蒼牙の狼王（氷属性）' },
  treeKing: { battle: 'battle/elites/ancient_treant', illust: 'illustrations/elites/ancient_treant', why: '古代樹人＝千年樹王' },
};
export const BOSS_UNASSIGNED = {
  witch: '茨の魔女に一致する素材が無い（エリートの dark_mage / medusa は外見・設定が異なる）',
  mimic: '宝箱の魔物の素材が無い（props の chest は「宝箱」そのものでボスとしての外見ではない）',
};

/** 武器種（素材名 → ゲームの武器タイプ）とレアリティ接尾辞 → 0..8 */
export const WEAPON_TYPE_MAP = {
  sword: 'sword', greatsword: 'greatsword', dagger: 'dagger', spear: 'spear', bow: 'bow',
  staff: 'staff', grimoire: 'tome', scythe: 'scythe', arcane: 'circle',
};
export const ARMOR_TYPE_MAP = { helmet: 'head', armor: 'body', gloves: 'hands', boots: 'feet', accessory: 'acc' };
export const RARITY_SUFFIX = ['n', 'r', 'sr', 'ssr', 'ur', 'lr', 'mr', 'gr', 'ex'];

/** ワールド（提供素材の 1〜20 番 ＝ WORLDS の id 1〜20） */
export const WORLD_SLOTS = [
  'forest', 'crystal_cave', 'ruined_capital', 'lava_realm', 'permafrost', 'sky_islands', 'underwater_city',
  'dragon_sanctuary', 'chaos_wasteland', 'abyss', 'angel_paradise', 'fallen_temple', 'spacetime',
  'astral_corridor', 'void', 'gods_battlefield', 'primordial_cosmos', 'end_dimension', 'creation_realm',
  'infinite_divine_realm',
];

/**
 * カテゴリ（提供素材のフォルダ → マニフェストのキー）
 *   map: 'char' | 'monster' | 'equip' | 'world' | null（null は仮 ID のまま登録＝将来用・汎用素材）
 *   px : ドット絵（拡大時に補間しない）
 */
export const PACK_CATEGORIES = {
  'battle/characters': { cat: 'bchar', map: 'char', px: 1 },
  'battle/monsters': { cat: 'bmon', map: 'monster', px: 1 },
  'battle/elites': { cat: 'belite', map: null, px: 1 },
  'battle/bosses': { cat: 'bgiant', map: null, px: 1 },
  'battle/hidden_bosses': { cat: 'bhidden', map: null, px: 1 },
  'battle/weapons': { cat: 'bweapon', map: 'equip', px: 1 },
  'battle/props': { cat: 'prop', map: null, px: 1 },
  'battle/effects': { cat: 'fx', map: null, px: 0 },
  'worlds/selection': { cat: 'worldsel', map: 'world', px: 0 },
  'worlds/ground': { cat: 'ground', map: 'world', px: 1 },
  'illustrations/portraits': { cat: 'portrait', map: 'char', px: 0 },
  'illustrations/chibi_reference': { cat: 'chibi', map: 'char', px: 0 },
  'illustrations/cards': { cat: 'card', map: 'char', px: 0 },
  'illustrations/equipment': { cat: 'iequip', map: 'equip', px: 0 },
  'illustrations/monsters': { cat: 'imon', map: 'monster', px: 0 },
  'illustrations/elites': { cat: 'ielite', map: null, px: 0 },
  'illustrations/bosses': { cat: 'igiant', map: null, px: 0 },
  'illustrations/hidden_bosses': { cat: 'ihidden', map: null, px: 0 },
};

/**
 * 正式アニメーション（assets/battle/animations/{キャラID}_{動作}.webp）のキャラごとの補足。
 *   キャラごとの定義は js/data/charMotions.js（CHAR_MOTIONS）にまとめてある（ゲーム本体も同じ表を読む）。
 *   facing … 素材の向き（'left'＝左向きに描かれている。ゲームは右向き基準なので、右へ進むときに反転して描く）
 *   faces  … 動作ごとに向きが違うときの、その動作の向き
 *   bodyPx … 1 コマの中の身長（頭頂〜足元の基準点、px）。戦闘用 1 枚絵と同じ大きさで表示するための基準
 *   pending … 修正版待ち（素材があってもマニフェストに載せない）
 * コマ数・コマの大きさ・足元の基準点は、素材と同じフォルダの {キャラID}.motion.json（提供の素材管理 JSON）から読む。
 * JSON 側に facing / body_px があればそちらを優先する。
 */
export const ANIM_CHAR_META = Object.fromEntries(Object.entries(CHAR_MOTIONS).map(([id, m]) => [id, {
  facing: m.facing, faces: m.faces || null, bodyPx: m.bodyPx, pending: m.status === 'pending',
}]));
