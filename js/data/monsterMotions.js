// =============================================================
// モンスターの戦闘モーション（正式アニメーション）の定義
//   素材：assets/battle/monster_animations/{素材ID}_{動作}.webp と {素材ID}.motion.json（コマ数・基準点・コマの時間）
//   ファイル名は提供素材の仮 ID（n_green_slime など）のまま置き、この表でゲーム内の敵 ID（slime など）に紐付ける。
//   tools/build-asset-manifest.mjs がこの表を読んで、manim/{敵ID}_{動作} としてマニフェストに登録する。
//   動作の再生（どの場面でどの動作を出すか・攻撃との同期）は js/render/monsterAnimator.js が行う。
//   敵の能力・行動（js/battle/）は一切変えない。ここに書くのは「見た目をどう合わせるか」だけ。
//
//   新しいモンスターを足すとき（強敵・巨大ボス・隠しボス）：
//     1) 素材を TIERS のフォルダに置く  2) この表に 1 行足す  3) node tools/build-asset-manifest.mjs
//   表に無い敵・素材が読み込めない敵は、これまでどおり戦闘用 1 枚絵（bmon/bboss）＋ motion.js の仮アニメーションで描く。
//
//   src      … 素材の仮 ID（ファイル名の先頭）
//   tier     … 'normal'（通常モンスター）| 'elite'（強敵）| 'giant'（巨大ボス）| 'hidden'（隠しボス）
//   facing   … 素材の向き 'right' | 'left' | 'front'（front＝正面寄り。右向きとして扱い、左へ進むときに反転）
//   bodyPx   … 待機 1 コマ目の長辺 px。motion.js の ENEMY_VIS.size（戦闘用 1 枚絵と同じ大きさ）に合わせる基準。
//              全動作で同じ倍率を使うので、攻撃で体を伸ばしても大きさは変わらない
//   fly      … 浮いている（影を離し、死亡モーションの間に地面へ落ちる）
//   strike   … 体当たり（接触ダメージ）の動作と「当たるコマ」at。プレイヤーに触れる直前に始め、
//              接触ダメージが入った瞬間にそのコマを出す。null＝接触の動作を出さない
//   eliteStrike … エリート（強化個体）の体当たり
//   shot     … 弾を撃つ動作と「放つコマ」at。弾が出る瞬間にそのコマになるよう、予備動作を前もって再生する
//   eliteShot … エリートの射撃（弾が増える）
//   aim / rest … 突進する敵の溜め（予兆の線が出ている間）と突進後の休み
//   fuse / eliteFuse … 自爆する敵の点滅（自爆まで）の動作。at のコマで自爆する
//   afterShot … 撃ったあとに続ける動作（弓兵の次の矢をつがえる）
//   dash / flee … 突進中・逃走中の高速移動の動作（run を使うのはこの 2 つだけ。ほかの敵の移動は速さに関係なく move。
//                 ノックバックで押されたときに走る動作にならないように）
//   teleport  … 瞬間移動の前後に消滅・出現の動作を出す（ゴブリン呪術師）
//   escape    … 倒されずに去るときの動作（宝ゴブリンの逃走。reverse＝逆再生してから消える）
//   fidget    … 立ち止まっている間にときどき出す動作（固有モーション）
//   taunt     … プレイヤーが倒れたときに出す動作（勝ち誇る・遠吠え・笑う）
//   note      … 確認したこと・注意点（素材に描き込まれたエフェクトなど）
// =============================================================

/** モンスターの 12 動作（提供素材の動作名） */
export const MONSTER_ACTS = ['idle', 'move', 'run', 'attack', 'special', 'cast', 'hurt', 'death', 'spawn', 'despawn', 'unique_a', 'unique_b'];

/** 段階ごとの素材フォルダ（assets/ からの相対パス）。今後の追加分はフォルダを作って表に足すだけでよい */
export const MONSTER_TIERS = {
  normal: { dir: 'battle/monster_animations', label: '通常モンスター', planned: 16 },
  elite: { dir: 'battle/elite_animations', label: '強敵', planned: 16 },
  giant: { dir: 'battle/boss_animations', label: '巨大ボス', planned: 16 },
  hidden: { dir: 'battle/hidden_boss_animations', label: '隠しボス', planned: 8 },
};

const R = 'right', L = 'left', F = 'front';

export const MONSTER_MOTIONS = {
  // ---- 通常モンスター 16 体（提供 ZIP astral_normal16。1〜16 番は ENEMIES の定義順と一致） ----
  slime: {
    src: 'n_green_slime', tier: 'normal', facing: F, bodyPx: 88,
    strike: { act: 'attack', at: 3 }, eliteStrike: { act: 'special', at: 4 },
    fidget: ['unique_a', 'unique_b'], taunt: 'unique_b',
    note: '体を伸ばして飛びかかる（3）。cast（体の中が光る）は使う場面が無い',
  },
  bat: {
    src: 'n_devil_bat', tier: 'normal', facing: R, bodyPx: 105, fly: true,
    strike: { act: 'attack', at: 3 }, eliteStrike: { act: 'special', at: 4 },
    fidget: ['unique_a', 'unique_b'], taunt: 'cast',
    note: '急降下して噛みつく（3）。special には斬撃の破片が描き込まれている（ゲーム側は接触に演出を出さないので重ならない）',
  },
  goblin: {
    src: 'n_goblin_clubber', tier: 'normal', facing: R, bodyPx: 104,
    strike: { act: 'attack', at: 3 }, eliteStrike: { act: 'special', at: 5 },
    fidget: ['unique_a'], taunt: 'unique_b',
    note: '棍棒を横に振る（3）、強化個体は跳んで叩きつける（5）。cast（叫ぶ）は使う場面が無い',
  },
  mushroom: {
    src: 'n_poison_mushroom', tier: 'normal', facing: F, bodyPx: 100,
    shot: { act: 'attack', at: 3 }, eliteShot: { act: 'cast', at: 2 },
    strike: { act: 'unique_a', at: 3 },
    fidget: ['unique_b'], taunt: 'unique_b',
    note: '縮んで胞子を吐く（3）。special は片側だけに紫の胞子雲が描き込まれていて、ゲームの胞子（周囲に円形に撒く弾）と重なるので使わない',
  },
  boar: {
    src: 'n_wild_boar', tier: 'normal', facing: R, bodyPx: 101,
    aim: 'cast', dash: 'run', rest: 'unique_a',
    strike: { act: 'attack', at: 3 }, eliteStrike: { act: 'special', at: 4 },
    fidget: ['unique_b'], taunt: 'unique_b',
    note: '突進の予兆の間は前足で地面をかく（cast）、突進は高速移動（run）、突進後は頭を振る（unique_a）',
  },
  archer: {
    src: 'n_skeleton_archer', tier: 'normal', facing: R, bodyPx: 92,
    shot: { act: 'attack', at: 5 }, eliteShot: { act: 'special', at: 7 }, afterShot: 'unique_a',
    strike: null,
    fidget: ['unique_b'], taunt: 'unique_b',
    note: '弓を引き絞って放つ（5）、強化個体の 3 本撃ちは special（7）。cast（紫の魔力をまとう弓）は魔法の矢が無いので使わない。'
      + '足のあいだに残っていた白い背景を透明にした（pockets --ymin 92）。足元の灰色の影は素材のまま',
  },
  wisp: {
    src: 'n_ghost', tier: 'normal', facing: L, bodyPx: 101, fly: true,
    shot: { act: 'cast', at: 6 }, eliteShot: { act: 'special', at: 4 },
    strike: { act: 'attack', at: 3 },
    fidget: ['unique_a', 'unique_b'], taunt: 'unique_a',
    note: '手元に青い炎の玉を作り（4〜5）、放つ（6）。強化個体は身を乗り出して放つ（special 4）',
  },
  treant: {
    src: 'n_treant', tier: 'normal', facing: F, bodyPx: 88,
    strike: { act: 'attack', at: 3 }, eliteStrike: { act: 'special', at: 4 },
    fidget: ['unique_b'], taunt: 'unique_a',
    note: '枝の腕を振る（3）。unique_a は両腕を広げて吠える。cast（葉が光る）は使う場面が無い',
  },
  bomber: {
    src: 'n_magma_beetle', tier: 'normal', facing: L, bodyPx: 108,
    fuse: { act: 'cast', at: 5 }, eliteFuse: { act: 'special', at: 5 },
    strike: null,
    fidget: ['unique_a', 'unique_b'], taunt: 'unique_b',
    note: '自爆までの点滅の間に溶岩が赤く光る（cast。強化個体は special で角を振り上げる）。自爆は死亡モーション。'
      + '近づくと触れる前（58 以内）に点滅に入るので、体当たりの attack は使う場面が無い',
  },
  caster: {
    src: 'n_goblin_mage', tier: 'normal', facing: R, bodyPx: 106,
    shot: { act: 'cast', at: 4 }, eliteShot: { act: 'special', at: 5 }, teleport: true,
    strike: { act: 'attack', at: 3 },
    fidget: ['unique_b', 'unique_a'], taunt: 'unique_a',
    note: '杖を掲げて呪いの魔法陣を出す（4）。瞬間移動は元の位置で消滅、移った先で出現（3 コマずつ）',
  },
  jelly: {
    src: 'n_thunder_jelly', tier: 'normal', facing: F, bodyPx: 101, fly: true,
    strike: { act: 'attack', at: 3 }, eliteStrike: { act: 'special', at: 4 },
    fidget: ['unique_a', 'unique_b'], taunt: 'cast',
    note: '触手を伸ばして刺す（3）。分裂は死亡モーションのあとに小ゼリーが出現モーションで現れる',
  },
  slimelet: {
    src: 'n_ice_slime', tier: 'normal', facing: F, bodyPx: 91,
    strike: { act: 'attack', at: 3 }, eliteStrike: { act: 'special', at: 5 },
    fidget: ['unique_a'], taunt: 'unique_b',
    note: '分裂ゼリーから生まれるとき出現モーション。cast（光をためる）は使う場面が無い',
  },
  wolf: {
    src: 'n_frost_wolf', tier: 'normal', facing: R, bodyPx: 97,
    strike: { act: 'attack', at: 3 }, eliteStrike: { act: 'special', at: 4 },
    fidget: ['unique_b'], taunt: 'unique_a',
    note: '飛びかかって噛みつく（3）。unique_a は遠吠え（プレイヤーが倒れたとき）。cast は使う場面が無い。'
      + '白い毛並みが背景と一緒に抜けていた穴を埋めた（fill --light --fur）',
  },
  goldgob: {
    src: 'n_treasure_goblin', tier: 'normal', facing: R, bodyPx: 101,
    strike: null, flee: 'run', escape: { act: 'spawn', reverse: true },
    fidget: [], taunt: 'unique_a',
    note: '逃げ回るだけの敵（攻撃力 0）なので attack・special・cast・unique_b は使う場面が無い。逃走は常に高速移動（run）、'
      + '逃げられたときは出現モーションを逆に再生して金貨の中へ消える',
  },
  minislime: {
    src: 'n_golden_slime', tier: 'normal', facing: F, bodyPx: 92,
    strike: { act: 'attack', at: 3 }, eliteStrike: { act: 'special', at: 5 },
    fidget: ['unique_a', 'unique_b'], taunt: 'unique_a',
    note: 'キングジェリーが生み出すジェリー兵。cast（王冠が光る）は使う場面が無い',
  },
  thornbat: {
    src: 'n_demon_bat', tier: 'normal', facing: R, bodyPx: 108, fly: true,
    strike: { act: 'attack', at: 4 }, eliteStrike: { act: 'special', at: 5 },
    fidget: ['unique_a', 'unique_b'], taunt: 'cast',
    note: '魔女の使い魔。急降下して噛みつく（4）',
  },
};

/** 敵 ID → 定義（無ければ null） */
export function monsterMotion(id) { return MONSTER_MOTIONS[id] || null; }
/** 素材の仮 ID → 敵 ID（無ければ null） */
export function monsterIdOfSrc(src) {
  for (const [id, m] of Object.entries(MONSTER_MOTIONS)) if (m.src === src) return id;
  return null;
}
/** 素材の向き（1＝右向き・正面、-1＝左向き） */
export function monsterFace(id) {
  const m = MONSTER_MOTIONS[id];
  return m && m.facing === 'left' ? -1 : 1;
}
/** その敵が実際に使う動作（場面のある動作）の一覧。テスト・素材の状況表で使う */
export function usedMonsterActs(id) {
  const m = MONSTER_MOTIONS[id];
  if (!m) return [];
  const s = new Set(['idle', 'move', 'hurt', 'death', 'spawn', 'despawn']);
  for (const k of ['strike', 'eliteStrike', 'shot', 'eliteShot', 'fuse', 'eliteFuse', 'escape']) if (m[k]) s.add(m[k].act);
  for (const k of ['aim', 'dash', 'flee', 'rest', 'afterShot', 'taunt']) if (m[k]) s.add(m[k]);
  for (const a of m.fidget || []) s.add(a);
  return MONSTER_ACTS.filter((a) => s.has(a));
}
