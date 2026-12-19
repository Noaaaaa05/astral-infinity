// =============================================================
// 機能解放テーブル
//   stage : このステージ番号をクリアすると解放（0 = 初期から）
//   phase : 実装段階。IMPLEMENTED_PHASE 以下なら実装済み。
//           それより大きいものは UI 上で「開発中（第N段階）」と明示し、
//           押しても機能があるかのように見せない。
// =============================================================

export const IMPLEMENTED_PHASE = 1;

export const FEATURES = [
  { id: 'gachaChar', name: 'キャラクターガチャ', stage: 0, phase: 1, icon: 'gacha', desc: 'ダイヤを使って新たな英雄を召喚できる。' },
  { id: 'equipment', name: '装備システム', stage: 3, phase: 1, icon: 'equip', desc: '装備を身につけて能力を強化。強化・分解・ロック・最適装備が使える。' },
  { id: 'eliteHunt', name: '強敵討伐', stage: 3, phase: 1, icon: 'boss', desc: '16 体の強敵モンスターに 1 体ずつ挑める。ステージ選択の「強敵討伐」から。初討伐でダイヤ 200 と装備。' },
  { id: 'gachaWeapon', name: '武器ガチャ', stage: 5, phase: 1, icon: 'gacha', desc: '強力な武器を召喚できる武器ガチャが開放された。' },
  { id: 'giantHunt', name: '神域討伐', stage: 5, phase: 1, icon: 'boss', desc: '16 体の巨大ボスに 1 体ずつ挑める。ステージ選択の「神域討伐」から。初討伐でダイヤ 500 とレアドロップ。' },
  { id: 'gachaArmor', name: '防具・装飾ガチャ', stage: 8, phase: 1, icon: 'gacha', desc: '頭・胴・腕・足・装飾を召喚できる防具ガチャが開放された。' },
  { id: 'gacha10', name: '10連ガチャ', stage: 10, phase: 1, icon: 'gacha', desc: '10回まとめて召喚。SR以上が1体確定！' },
  { id: 'evolution', name: '武器進化', stage: 15, phase: 1, icon: 'evolve', desc: '戦闘中、Lv8の武器と対応するパッシブを所持して宝箱を開けると、武器が進化する。' },
  { id: 'fusion', name: '武器融合', stage: 15, phase: 3, icon: 'evolve', desc: '2つの最大Lv武器を融合して新たな武器を生み出す。' },
  { id: 'skillBoard', name: 'スキルボード', stage: 20, phase: 3, icon: 'board', desc: '500ノード超の巨大スキルボードで永続強化。' },
  { id: 'hardMode', name: '難易度：ハード', stage: 20, phase: 2, icon: 'stage', desc: '敵が強化された高難易度。報酬も増加。' },
  { id: 'gachaRelic', name: '神遺物ガチャ', stage: 25, phase: 2, icon: 'gacha', desc: '神々の遺物を召喚できる。' },
  { id: 'forge', name: '装備合成・錬成', stage: 30, phase: 3, icon: 'forge', desc: '装備の合成・錬成・能力再抽選・進化。' },
  { id: 'gachaElement', name: '属性別ガチャ', stage: 35, phase: 2, icon: 'gacha', desc: '特定属性のキャラ・装備の排出率アップ。' },
  { id: 'dungeon', name: 'ダンジョン探索', stage: 40, phase: 3, icon: 'dungeon', desc: '属性・素材ダンジョンや無限の塔に挑む。' },
  { id: 'awaken', name: 'キャラクター覚醒', stage: 50, phase: 3, icon: 'awaken', desc: 'キャラクターを覚醒形態へ。' },
  { id: 'bossRush', name: 'ボスラッシュ', stage: 60, phase: 3, icon: 'boss', desc: '歴代ボスと連続で戦う。' },
  { id: 'expedition', name: '放置探索・遠征', stage: 75, phase: 4, icon: 'expedition', desc: '仲間を遠征に送り、放置報酬を得る。' },
  { id: 'rebirth', name: '転生', stage: 100, phase: 4, icon: 'rebirth', desc: '進行をリセットし、強力な永続能力を得る。' },
  { id: 'deify', name: '神格化', stage: 150, phase: 4, icon: 'rebirth', desc: '神格へ至る上位リセット。' },
  { id: 'transcend', name: '超越', stage: 200, phase: 4, icon: 'rebirth', desc: '次元を超える上位リセット。' },
  { id: 'genesis', name: '創世', stage: 300, phase: 4, icon: 'rebirth', desc: '世界を創り直す最上位リセット。' },
  { id: 'infinite', name: '無限ステージ', stage: 400, phase: 4, icon: 'stage', desc: '上限のない無限ステージ。' },
];

export const FEATURE_BY_ID = Object.fromEntries(FEATURES.map((f) => [f.id, f]));

export function isImplemented(id) {
  const f = FEATURE_BY_ID[id];
  return !!f && f.phase <= IMPLEMENTED_PHASE;
}
/** 条件達成済みか（実装状況とは独立） */
export function isReached(state, id) {
  const f = FEATURE_BY_ID[id];
  if (!f) return false;
  return (state.progress.maxStage || 0) >= f.stage;
}
/** 実際に利用可能か */
export function isUnlocked(state, id) { return isReached(state, id) && isImplemented(id); }

export function unlockConditionText(id) {
  const f = FEATURE_BY_ID[id];
  if (!f) return '';
  if (f.stage === 0) return '初期解放';
  return 'ステージ' + f.stage + 'クリアで解放';
}
export function phaseText(id) {
  const f = FEATURE_BY_ID[id];
  if (!f || f.phase <= IMPLEMENTED_PHASE) return '';
  return '開発中（第' + f.phase + '段階で実装予定）';
}

/** maxStage が prev → next に上がった時に新たに条件達成した機能 */
export function newlyReached(prevMax, nextMax) {
  return FEATURES.filter((f) => f.stage > 0 && f.stage > prevMax && f.stage <= nextMax);
}
