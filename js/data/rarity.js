// =============================================================
// レアリティ定義と排出率
//   weight は 100,000 分率（0.001% = 1）。合計は必ず 100,000。
// =============================================================

export const RARITIES = [
  { id: 'N', tier: 0, weight: 40000, rate: 40, color: '#aab4c3', color2: '#5d6675', glow: '#d6dde8', statMul: 1.0, name: 'ノーマル' },
  { id: 'R', tier: 1, weight: 28000, rate: 28, color: '#4fb6ff', color2: '#1c5fa8', glow: '#9ad8ff', statMul: 1.28, name: 'レア' },
  { id: 'SR', tier: 2, weight: 18000, rate: 18, color: '#b47cff', color2: '#5b2ea8', glow: '#dcc2ff', statMul: 1.65, name: 'スーパーレア' },
  { id: 'SSR', tier: 3, weight: 9000, rate: 9, color: '#ffcf3f', color2: '#a87200', glow: '#fff0a8', statMul: 2.15, name: 'ダブルスーパーレア' },
  { id: 'UR', tier: 4, weight: 3500, rate: 3.5, color: '#ff8a3d', color2: '#c2185b', glow: '#ffd0a0', statMul: 2.85, name: 'ウルトラレア', rainbow: true },
  { id: 'LR', tier: 5, weight: 1200, rate: 1.2, color: '#ff3d6e', color2: '#7a0026', glow: '#ffa0b8', statMul: 3.8, name: 'レジェンドレア' },
  { id: 'MR', tier: 6, weight: 250, rate: 0.25, color: '#3df5ff', color2: '#5a1fd1', glow: '#c8fbff', statMul: 5.1, name: 'ミシックレア' },
  { id: 'GR', tier: 7, weight: 49, rate: 0.049, color: '#fff7d6', color2: '#d4a017', glow: '#ffffff', statMul: 7.0, name: 'ジェネシスレア' },
  { id: 'EX', tier: 8, weight: 1, rate: 0.001, color: '#ff1f3d', color2: '#12000a', glow: '#ff6b7f', statMul: 9.5, name: 'エクストリーム' },
];

export const TOTAL_WEIGHT = 100000;
export const RARITY_BY_ID = Object.fromEntries(RARITIES.map((r) => [r.id, r]));
export const RARITY_IDS = RARITIES.map((r) => r.id);
export const tierOf = (id) => (RARITY_BY_ID[id] ? RARITY_BY_ID[id].tier : 0);
export const rarityColor = (id) => (RARITY_BY_ID[id] ? RARITY_BY_ID[id].color : '#fff');

/** tier 以上のみに絞った再正規化テーブル（確定枠・天井用） */
export function tableAtLeast(minTier) {
  const list = RARITIES.filter((r) => r.tier >= minTier);
  const total = list.reduce((a, r) => a + r.weight, 0);
  return { list, total };
}

/** 表示用：確定枠・天井の実効確率（%） */
export function guaranteedRates(minTier) {
  const { list, total } = tableAtLeast(minTier);
  return list.map((r) => ({ id: r.id, rate: (r.weight / total) * 100 }));
}

// 起動時の整合性チェック（合計 100%）
const sum = RARITIES.reduce((a, r) => a + r.weight, 0);
if (sum !== TOTAL_WEIGHT) throw new Error('Rarity weights must sum to ' + TOTAL_WEIGHT + ' (got ' + sum + ')');
