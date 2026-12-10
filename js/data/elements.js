// =============================================================
// 属性と相性
//   氷 > 炎 > 風 > 雷 > 氷 （4すくみ）、 光 ⇄ 闇（相互に有利）
// =============================================================

export const ELEMENTS = {
  fire: { id: 'fire', name: '炎', color: '#ff6b3d', color2: '#ffcc4d', status: '燃焼', statusDesc: '一定時間継続ダメージ' },
  ice: { id: 'ice', name: '氷', color: '#59c8ff', color2: '#e0fbff', status: '凍結', statusDesc: '移動速度低下・確率で凍結' },
  thunder: { id: 'thunder', name: '雷', color: '#ffe14d', color2: '#fffbe0', status: '感電', statusDesc: '確率で短時間スタン' },
  wind: { id: 'wind', name: '風', color: '#5fe38f', color2: '#d8ffe6', status: '烈風', statusDesc: 'ノックバック強化' },
  light: { id: 'light', name: '光', color: '#fff0a0', color2: '#ffffff', status: '聖痕', statusDesc: '被ダメージ増加' },
  dark: { id: 'dark', name: '闇', color: '#b06bff', color2: '#3a0d66', status: '呪い', statusDesc: '継続ダメージ・被ダメージ増加' },
};
export const ELEMENT_IDS = Object.keys(ELEMENTS);

const STRONG = { ice: 'fire', fire: 'wind', wind: 'thunder', thunder: 'ice', light: 'dark', dark: 'light' };

export const ADV_MUL = 1.5;
export const DISADV_MUL = 0.75;

/** 攻撃属性 a → 防御属性 d の倍率 */
export function elementMul(a, d) {
  if (!a || !d) return 1;
  if (STRONG[a] === d) return ADV_MUL;
  if (STRONG[d] === a && a !== 'light' && a !== 'dark') return DISADV_MUL;
  return 1;
}
export function strongAgainst(a) { return STRONG[a]; }
export function weakAgainst(a) { return Object.keys(STRONG).find((k) => STRONG[k] === a && k !== 'light' && k !== 'dark' && a !== 'light' && a !== 'dark'); }
