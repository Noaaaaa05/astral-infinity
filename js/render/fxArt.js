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

// ---- 必殺技の発動時に重ねる提供エフェクト ----
// [名前, 基準半径（範囲倍率をかける前・実際の必殺技の半径に合わせる）, 大きさ（半径に対する直径の倍率）, 寿命(秒), 位置, 回転速度]
//   位置：'self' = 主人公の中心に追従 / 'under' = 足元（キャラの下に描く）/ 'above' = 頭上に追従
//   基準半径は js/battle/ultimates.js の範囲と同じ（例：旋風乱舞 230、聖盾の衝撃波 280、狂化の衝撃波 180）
export const ULT_FX = {
  bladeStorm: [['circular_slash', 230, 2.0, 1.5, 'self', 5]],
  meteor: [['meteor_shower', 110, 1.6, 1.4, 'above']],
  blizzard: [['ice_tornado', 80, 1.6, 1.2, 'self'], ['area_freeze', 140, 2.0, 2.4, 'under']],
  shadowStrike: [['space_cut', 80, 1.8, 0.6, 'self']],
  arrowRain: [['wind_blade', 90, 1.6, 0.8, 'self', 3]],
  summonSpirits: [['heavenly_light', 70, 1.6, 1.0, 'above']],
  holyShield: [['divine_domain', 280, 1.4, 1.0, 'under']],
  berserk: [['ground_smash', 180, 1.2, 0.8, 'under']],
  netherGate: [['fallen_wave', 80, 1.6, 1.2, 'above']],
  dragonBreath: [['giant_storm', 90, 1.8, 1.4, 'above']],
  demonSwords: [['vertical_slash', 150, 1.4, 1.0, 'self']],
  timeStop: [['time_stop', 150, 1.8, 1.6, 'self', 0.6]],
  judgment: [['judgment', 80, 1.8, 1.2, 'above']],
  blackHole: [['void_erase', 70, 1.6, 1.2, 'above', 1.5]],
  genesis: [['creation_magic', 160, 2.0, 1.4, 'self', 0.4]],
};
/** 属性による差し替え（ult.type + ':' + 属性） */
export const ULT_FX_ELEM = {
  'bladeStorm:fire': [['fire_tornado', 120, 1.4, 1.5, 'self'], ['circular_slash', 230, 2.0, 1.5, 'self', 5]],
  'berserk:fire': [['inferno', 90, 1.6, 1.0, 'self'], ['ground_smash', 180, 1.2, 0.8, 'under']],
  'berserk:thunder': [['chain_lightning', 180, 1.4, 0.9, 'self'], ['ground_smash', 180, 1.2, 0.8, 'under']],
  'berserk:dark': [['earthquake', 180, 1.4, 1.0, 'under'], ['fallen_wave', 70, 1.6, 1.0, 'above']],
  'dragonBreath:ice': [['ice_dragon', 90, 1.8, 1.4, 'above']],
  'judgment:thunder': [['chain_lightning', 150, 1.8, 1.0, 'self'], ['divine_lightning', 80, 1.6, 1.0, 'above']],
  'summonSpirits:wind': [['flower_storm', 120, 2.0, 1.4, 'self']],
  'shadowStrike:wind': [['time_acceleration', 80, 1.8, 0.8, 'self']],
};
/** キャラ固有の差し替え（上位レアリティの必殺技を個別に見せる） */
export const ULT_FX_CHAR = {
  sr_kaito: [['fire_dragon', 80, 1.8, 1.2, 'above'], ['inferno', 90, 1.6, 1.0, 'self']],
  ssr_ignis: [['meteor_shower', 120, 1.8, 1.6, 'above'], ['lava_eruption', 90, 1.4, 1.2, 'under']],
  lr_seraphina: [['divine_punishment', 90, 1.8, 1.3, 'above']],
  lr_abyss: [['cross_slash', 150, 1.8, 1.2, 'self']],
  ur_chronoa: [['time_stop', 150, 2.0, 1.8, 'self', 0.6], ['dimensional_collapse', 70, 1.6, 1.2, 'above']],
  mr_zenova: [['world_end', 90, 1.6, 1.4, 'above', 0.5]],
  ex_voidzero: [['void_erase', 80, 1.6, 1.4, 'above', 1.5], ['world_end', 70, 1.4, 1.6, 'above', -0.5]],
};
/** キャラの必殺技に重ねるエフェクトの一覧 */
export function ultFxFor(charDef) {
  const u = charDef.ult;
  const elem = u.elem || charDef.element;
  return ULT_FX_CHAR[charDef.id] || ULT_FX_ELEM[u.type + ':' + elem] || ULT_FX[u.type] || [];
}
