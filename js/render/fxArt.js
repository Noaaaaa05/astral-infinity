// =============================================================
// エフェクト画像（fx/{名前}）の割り当て
//   エンジンのエフェクトは「種類・色・範囲」だけを持つので、色から属性を推定し、
//   属性 × 用途（弾・爆発・柱・槍…）で提供素材のエフェクト静止画を選ぶ。
//   画像は回転・拡大・移動・発光・透明度で動かす（renderer.drawFxImage）。
//   大きさは必ず実際の判定範囲（r・len など）から決め、見た目と当たり範囲を一致させる。
// =============================================================

/** 色（#rrggbb）→ 属性 */
const elemCache = new Map();
export function elemOfColor(hex) {
  if (!hex || hex[0] !== '#' || hex.length < 7) return null;
  let v = elemCache.get(hex);
  if (v !== undefined) return v;
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let hue = 0;
  if (d) {
    if (mx === r) hue = 60 * (((g - b) / d) % 6);
    else if (mx === g) hue = 60 * ((b - r) / d + 2);
    else hue = 60 * ((r - g) / d + 4);
    if (hue < 0) hue += 360;
  }
  if (s < 0.25 || l > 0.9) v = l > 0.6 ? 'light' : 'dark';
  else if (hue < 18 || hue >= 340) v = 'fire';
  else if (hue < 42) v = l > 0.72 ? 'light' : 'fire';
  else if (hue < 68) v = l > 0.8 ? 'light' : 'thunder';
  else if (hue < 125) v = 'poison';
  else if (hue < 170) v = 'wind';
  else if (hue < 235) v = 'ice';
  else v = 'dark';
  elemCache.set(hex, v);
  return v;
}

/** 用途 × 属性 → エフェクト画像 */
export const FX_BY = {
  ball: { fire: 'fireball', ice: 'ice_ball', thunder: 'lightning_ball', wind: 'wind_blade', light: 'light_ball', dark: 'dark_ball', poison: 'poison_ball', water: 'water_ball' },
  burst: { fire: 'fire_burst', ice: 'ice_burst', thunder: 'lightning_ball', wind: 'tornado', light: 'holy_burst', dark: 'abyss_burst', poison: 'poison_mist' },
  pillar: { fire: 'fire_pillar', ice: 'absolute_zero', thunder: 'divine_lightning', wind: 'tornado', light: 'light_pillar', dark: 'dark_pillar', poison: 'poison_mist' },
  spear: { fire: 'fire_arrow', ice: 'ice_spear', thunder: 'lightning_spear', wind: 'wind_blade', light: 'holy_spear', dark: 'lightning_spear', poison: 'ice_arrow' },
  slash: { fire: 'sweep', ice: 'slash', thunder: 'sweep', wind: 'vacuum_slash', light: 'slash', dark: 'dark_slash', poison: 'vacuum_slash' },
  cone: { fire: 'flame_thrower', ice: 'blizzard', thunder: 'windstorm', wind: 'windstorm', light: 'windstorm', dark: 'windstorm', poison: 'poison_mist' },
  buff: { attack: 'attack_buff', defense: 'defense_buff', speed: 'speed_buff', crit: 'critical_buff' },
};
export function fxFor(use, color, fallback) {
  const t = FX_BY[use];
  const e = elemOfColor(color);
  return (t && e && t[e]) || fallback || null;
}

/**
 * 画像が「向いている」方向（ラジアン。0＝右、-π/4＝右上）。
 * 進行方向へ回転させるときに差し引く。円形・左右対称のものは null（回転させない・ゆっくり回す）。
 */
export const FX_DIR = {
  slash: 0, sweep: 0, combo_slash: 0, giant_slash: 0, dark_slash: 0, vacuum_slash: 0, wind_blade: 0, circular_slash: null,
  thrust: 0, fire_arrow: -Math.PI / 4, ice_arrow: -Math.PI / 4, ice_spear: -Math.PI / 4, holy_spear: -Math.PI / 4,
  lightning_spear: -Math.PI / 4, fireball: -0.3, ice_ball: -0.6, dark_ball: -0.6, meteor: Math.PI * 0.72,
  flame_thrower: 0, blizzard: 0, windstorm: 0,
};

/** 武器種（装備）ごとの近接エフェクト。強さ（レアリティ）で大きさ・輝きが増す（ダメージは変えない） */
export const WEAPON_TYPE_FX = {
  sword: 'slash', greatsword: 'giant_slash', dagger: 'combo_slash', spear: 'thrust', bow: 'wind_blade',
  staff: 'light_ball', tome: 'curse', scythe: 'dark_slash', circle: 'summon_circle',
};
