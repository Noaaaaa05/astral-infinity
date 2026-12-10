// =============================================================
// ステージ背景テーマ（純粋なデータ。描画は render/background.js）
//   新しい世界を実装するときは、ここにテーマを1つ追加する。
//   画像素材を使う場合は assets/tiles/{テーマ}_{パーツ}.png を置く
//   （例：forest_ground.png、forest_tree_1.png）。無ければ手続き描画になる。
// =============================================================

/** 画像素材で差し替えできるパーツ名 */
export const THEME_PARTS = ['ground', 'grass', 'flower', 'tree', 'rock', 'water', 'ruin', 'deco'];

/**
 * base/base2 : 地面の色と色ムラ
 * blades     : 草・粒の色
 * path       : 小道の色
 * river      : 川（water=水面, bank=岸, foam=波, kind=water/lava/ice/void）
 * deco       : 装飾の種類と出現比率（render/background.js の DECO_DRAW のキー）
 * ruinChance : 遺跡（石畳と柱）が出るチャンクの割合
 * light      : 画面全体の色味（ムードの基準）
 */
export const THEMES = {
  forest: {
    name: '森林', base: '#2e5a31', base2: '#3b6d3a', dark: '#22462a', blades: ['#4f8f45', '#2f6a33', '#6aa850', '#3d7a3a'],
    path: '#7a6844', river: { water: '#2f86b8', deep: '#1f5f8f', bank: '#5a4a2e', foam: '#cfefff', kind: 'water', every: 1500 },
    deco: { tree: 26, bush: 14, flower: 22, rock: 12, mushroom: 7, stump: 6, log: 4, pillar: 4 }, ruinChance: 0.1,
  },
  gold: {
    name: '黄金の森', base: '#4e421e', base2: '#5e4e22', dark: '#3a3012', blades: ['#8a7228', '#c8a040', '#6b5a1e'],
    path: '#c8a050', river: { water: '#d8a83a', deep: '#a87a1a', bank: '#6b5020', foam: '#fff6c0', kind: 'water', every: 1700 },
    deco: { goldtree: 24, goldpile: 24, gem: 14, flower: 10, rock: 8, pillar: 6 }, ruinChance: 0.14,
  },
  cave: {
    name: '洞窟', base: '#2a2538', base2: '#362e4a', dark: '#1a1626', blades: ['#4a3f66', '#5a4a7a', '#2a2240'],
    path: '#4a4060', river: { water: '#4a3aa8', deep: '#2a1a6a', bank: '#1a1424', foam: '#b8a8ff', kind: 'water', every: 1800 },
    deco: { crystal: 26, stalagmite: 22, rock: 24, mushroomGlow: 12, pillar: 4 }, ruinChance: 0.06,
  },
  ruins: {
    name: '遺跡', base: '#5a5040', base2: '#6a5e4a', dark: '#40382c', blades: ['#7a6e58', '#4a6a3a', '#8a7e66'],
    path: '#8a7e68', river: { water: '#3a7aa0', deep: '#245a7a', bank: '#4a4234', foam: '#d8f0ff', kind: 'water', every: 2200 },
    deco: { pillar: 22, rubble: 22, bush: 10, rock: 16, tree: 8, statue: 6 }, ruinChance: 0.32,
  },
  inferno: {
    name: '魔界', base: '#3a1612', base2: '#4a1c14', dark: '#240a08', blades: ['#5a2418', '#7a2a1a', '#2a0e0a'],
    path: '#5a2a1a', river: { water: '#ff5a1a', deep: '#c02a0a', bank: '#1a0806', foam: '#ffd060', kind: 'lava', every: 1300 },
    deco: { lavarock: 30, deadtree: 18, bones: 14, ember: 14, crystal: 6 }, ruinChance: 0.08,
  },
  tundra: {
    name: '雪原', base: '#d6e6f0', base2: '#e8f2f8', dark: '#b8cfe0', blades: ['#ffffff', '#b8d0e0', '#a0c0d8'],
    path: '#a8c0d4', river: { water: '#9ad8f0', deep: '#6ab0d8', bank: '#ffffff', foam: '#ffffff', kind: 'ice', every: 1600 },
    deco: { snowpine: 30, icecrystal: 20, rock: 16, snowdrift: 18 }, ruinChance: 0.06,
  },
  sky: {
    name: '浮遊島', base: '#5aa860', base2: '#6ec070', dark: '#3f8a48', blades: ['#8ad880', '#5aa860', '#b0f0a0'],
    path: '#e0d8c0', river: { water: '#8fd0ff', deep: '#5ab0f0', bank: '#f0f0f0', foam: '#ffffff', kind: 'water', every: 1700 },
    deco: { cloud: 24, flower: 22, pillar: 12, bush: 14, rock: 10 }, ruinChance: 0.16,
  },
  heaven: {
    name: '天界', base: '#efe6cc', base2: '#f8f0dc', dark: '#d8cca8', blades: ['#fff8e0', '#e8d8a8', '#ffffff'],
    path: '#e0c878', river: { water: '#fff0b0', deep: '#ffd860', bank: '#ffffff', foam: '#ffffff', kind: 'water', every: 1900 },
    deco: { cloud: 26, pillar: 22, flower: 20, statue: 8, gem: 8 }, ruinChance: 0.22,
  },
  cosmos: {
    name: '宇宙', base: '#0c0c26', base2: '#16143a', dark: '#06061a', blades: ['#ffffff', '#9fb0ff', '#ff9ff0'],
    path: '#2a2a5a', river: { water: '#5a3aff', deep: '#2a0a8a', bank: '#0a0a20', foam: '#d8c8ff', kind: 'void', every: 1600 },
    deco: { star: 34, crystal: 24, asteroid: 22, nebula: 10 }, ruinChance: 0.05,
  },
};

/** 未実装の世界テーマ → 最も近い実装済みテーマ */
export const THEME_ALIAS = {
  deepsea: 'cave', dragon: 'inferno', chaos: 'ruins', abyss: 'cave', fallen: 'ruins', time: 'cosmos',
  astral: 'cosmos', void: 'cosmos', godwar: 'heaven', end: 'inferno', genesis: 'heaven', infinite: 'cosmos', beyond: 'cosmos',
};
export function themeOf(id) {
  if (THEMES[id]) return THEMES[id];
  return THEMES[THEME_ALIAS[id]] || THEMES.forest;
}
export function themeIdOf(id) { return THEMES[id] ? id : (THEME_ALIAS[id] && THEMES[THEME_ALIAS[id]] ? THEME_ALIAS[id] : 'forest'); }

/**
 * 時間帯・ムード（画面全体に重ねる色）
 *   tint   : 乗算的に重ねる色（source-over、薄く）
 *   glow   : 画面上部からの光
 *   vignette: 周辺減光の強さ
 */
export const MOODS = {
  day: { name: '昼', tint: null, glow: 'rgba(255,250,210,0.10)', rays: true, vignette: 0.28 },
  golden: { name: '夕方前', tint: 'rgba(255,170,60,0.10)', glow: 'rgba(255,210,120,0.14)', rays: true, vignette: 0.32 },
  dusk: { name: '黄昏', tint: 'rgba(170,70,90,0.16)', glow: 'rgba(255,140,90,0.12)', rays: false, vignette: 0.42 },
  mystic: { name: '神秘', tint: 'rgba(70,40,160,0.16)', glow: 'rgba(170,140,255,0.12)', rays: false, vignette: 0.45, motes: '#c8b8ff' },
  night: { name: '夜', tint: 'rgba(10,20,70,0.22)', glow: null, rays: false, vignette: 0.5, motes: '#c8ff9a' },
};

/** ステージ番号・ギミックからムードを決める（第1世界は進むほど暗く神秘的に） */
export function moodOf(stage) {
  if (!stage) return 'day';
  if (stage.gimmicks && stage.gimmicks.includes('night')) return 'night';
  if (stage.theme === 'gold') return 'golden';
  const n = typeof stage.num === 'number' ? stage.num : 1;
  if (n <= 5) return 'day';
  if (n <= 10) return 'golden';
  if (n <= 15) return 'dusk';
  return 'mystic';
}
