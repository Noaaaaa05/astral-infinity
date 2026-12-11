// =============================================================
// 戦闘内スキル：武器（自動攻撃）・パッシブ・進化
//   武器の挙動は battle/weapons.js の BEHAVIORS[id] が担当。
//   base   : Lv1 の性能（dmg は攻撃力に対する倍率）
//   levels : Lv2〜Lv8 で加算される差分（累積）
//            dmg/area/speed は割合加算、cd は乗算(1+cd)、amount/pierce/chain は加算、dur は秒加算
// =============================================================

export const WEAPONS = {
  slash: {
    name: '星刃斬', icon: 'sword', elem: null, color: '#cfe8ff', desc: '最も近い敵の方向へ弧状の斬撃を放つ。',
    base: { dmg: 1.6, cd: 1.15, amount: 1, area: 1, pierce: 999, kb: 1.2 },
    levels: [{ dmg: 0.3 }, { area: 0.2 }, { amount: 1, desc: '背後にも斬撃' }, { dmg: 0.3 }, { cd: -0.15 }, { area: 0.25 }, { dmg: 0.5 }],
  },
  bolt: {
    name: '魔弾', icon: 'orb', elem: null, color: '#ff9a5a', desc: '最も近い敵を追尾する魔力弾を放つ。',
    base: { dmg: 1.15, cd: 1.0, amount: 1, area: 1, speed: 430, pierce: 1 },
    levels: [{ amount: 1 }, { dmg: 0.3 }, { amount: 1 }, { cd: -0.15 }, { amount: 1 }, { dmg: 0.4 }, { amount: 1, pierce: 1 }],
  },
  dagger: {
    name: '影短剣', icon: 'dagger', elem: null, color: '#d0c0ff', desc: '移動方向へ高速の短剣を投げる。',
    base: { dmg: 0.85, cd: 0.85, amount: 2, area: 1, speed: 680, pierce: 1 },
    levels: [{ amount: 1 }, { dmg: 0.3 }, { pierce: 1 }, { amount: 1 }, { cd: -0.2 }, { amount: 1 }, { dmg: 0.5 }],
  },
  arrow: {
    name: '天弓', icon: 'bow', elem: 'wind', color: '#a8ffcf', desc: '遠くの敵へ貫通する矢を放つ。',
    base: { dmg: 1.5, cd: 1.35, amount: 1, area: 1, speed: 760, pierce: 3 },
    levels: [{ amount: 1 }, { dmg: 0.4 }, { pierce: 2 }, { amount: 1 }, { cd: -0.2 }, { amount: 1 }, { dmg: 0.6, crit: 0.1 }],
  },
  orbit: {
    name: '守護星環', icon: 'star', elem: 'light', color: '#fff0a0', desc: '自分の周囲を回る星を生み出す。',
    base: { dmg: 0.8, cd: 3.0, amount: 2, area: 1, speed: 3.2, dur: 3.2, pierce: 999 },
    levels: [{ amount: 1 }, { dmg: 0.3 }, { dur: 1, speed: 0.2 }, { amount: 1 }, { area: 0.25 }, { dmg: 0.4 }, { permanent: true, desc: '常時展開' }],
  },
  aura: {
    name: '聖域', icon: 'aura', elem: 'light', color: '#fff3b0', desc: '周囲の敵に継続ダメージを与え、鈍足にする。',
    base: { dmg: 0.5, cd: 0.5, amount: 1, area: 1, pierce: 999 },
    levels: [{ area: 0.2 }, { dmg: 0.3 }, { area: 0.2 }, { cd: -0.2 }, { dmg: 0.4 }, { area: 0.2 }, { dmg: 0.5, kb: true, desc: '敵を押し返す' }],
  },
  lightning: {
    name: '雷撃', icon: 'bolt', elem: 'thunder', color: '#ffe14d', desc: 'ランダムな敵に落雷。連鎖する。',
    base: { dmg: 1.8, cd: 1.6, amount: 1, area: 1, chain: 0 },
    levels: [{ amount: 1 }, { dmg: 0.3 }, { chain: 1 }, { amount: 1 }, { cd: -0.2 }, { area: 0.4 }, { amount: 2, dmg: 0.4 }],
  },
  meteor: {
    name: '隕石', icon: 'meteor', elem: 'fire', color: '#ff6b3d', desc: '敵の密集地に隕石を落とす。着弾地点は燃え続ける。',
    base: { dmg: 3.0, cd: 2.4, amount: 1, area: 1 },
    levels: [{ amount: 1 }, { dmg: 0.3 }, { area: 0.25 }, { amount: 1 }, { cd: -0.2 }, { dmg: 0.4 }, { amount: 2 }],
  },
  frost: {
    name: '氷槍', icon: 'ice', elem: 'ice', color: '#9fe0ff', desc: '貫通する氷の槍。確率で凍結させる。',
    base: { dmg: 1.4, cd: 1.3, amount: 1, area: 1, speed: 540, pierce: 5, freeze: 0.2 },
    levels: [{ amount: 1 }, { dmg: 0.3 }, { freeze: 0.1 }, { amount: 1 }, { pierce: 5, speed: 0.2 }, { dmg: 0.4 }, { amount: 2 }],
  },
  gravity: {
    name: '重力球', icon: 'gravity', elem: 'dark', color: '#b06bff', desc: '敵を引き寄せ押し潰す重力球を生む。',
    base: { dmg: 0.45, cd: 4.0, amount: 1, area: 1, dur: 3.0, speed: 60 },
    levels: [{ dmg: 0.3 }, { area: 0.25 }, { amount: 1 }, { dur: 1 }, { dmg: 0.4 }, { area: 0.25 }, { amount: 1 }],
  },
  familiar: {
    name: '小精霊', icon: 'spirit', elem: null, color: '#ffd6f0', desc: '敵に体当たりする精霊を召喚する。',
    base: { dmg: 1.0, cd: 0.6, amount: 1, area: 1, speed: 260 },
    levels: [{ amount: 1 }, { dmg: 0.3 }, { speed: 0.3 }, { amount: 1 }, { dmg: 0.4 }, { amount: 1 }, { dmg: 0.5, area: 0.5, desc: '体当たりが範囲攻撃に' }],
  },
  skull: {
    name: '怨霊', icon: 'skull', elem: 'dark', color: '#9cff9a', desc: '敵を追尾し爆発する怨霊。呪いを付与。',
    base: { dmg: 1.6, cd: 1.5, amount: 1, area: 1, speed: 270 },
    levels: [{ amount: 1 }, { dmg: 0.3 }, { area: 0.3 }, { amount: 1 }, { cd: -0.2 }, { dmg: 0.4 }, { amount: 2 }],
  },
  axe: {
    name: '旋回斧', icon: 'axe', elem: null, color: '#ffcf9a', desc: '放物線を描いて落ちる大斧を投げる。',
    base: { dmg: 2.3, cd: 1.4, amount: 1, area: 1, speed: 1, pierce: 4 },
    levels: [{ amount: 1 }, { dmg: 0.3 }, { area: 0.2 }, { amount: 1 }, { cd: -0.15 }, { dmg: 0.4 }, { amount: 1, pierce: 99 }],
  },
  quake: {
    name: '雷鳴衝', icon: 'wave', elem: 'thunder', color: '#ffe14d', desc: '自分を中心に衝撃波を放ち、敵を吹き飛ばす。',
    base: { dmg: 1.6, cd: 3.0, amount: 1, area: 1, stun: 0.3 },
    levels: [{ dmg: 0.3 }, { area: 0.2 }, { cd: -0.15 }, { stun: 0.3 }, { dmg: 0.4 }, { area: 0.25 }, { amount: 1, desc: '二重衝撃波' }],
  },
  spear: {
    name: '竜槍', icon: 'spear', elem: 'wind', color: '#b8ffd8', desc: '向いている方向へ鋭い突きを放つ。全貫通。',
    base: { dmg: 2.0, cd: 1.5, amount: 1, area: 1 },
    levels: [{ dmg: 0.3 }, { area: 0.25 }, { amount: 1, desc: '背後にも突き' }, { cd: -0.2 }, { dmg: 0.4 }, { area: 0.25 }, { amount: 2, desc: '斜め方向にも突き' }],
  },
  firetrail: {
    name: '炎の轍', icon: 'fire', elem: 'fire', color: '#ff7a3d', desc: '歩いた跡に燃え盛る炎を残す。',
    base: { dmg: 0.4, cd: 0.32, amount: 1, area: 1, dur: 2.5 },
    levels: [{ dmg: 0.3 }, { dur: 1 }, { area: 0.25 }, { dmg: 0.4 }, { cd: -0.2 }, { area: 0.25 }, { dmg: 0.5 }],
  },
  starfall: {
    name: '星落', icon: 'starfall', elem: 'light', color: '#fff6b0', desc: 'ランダムな敵に星を落とす。',
    base: { dmg: 1.7, cd: 1.8, amount: 1, area: 1 },
    levels: [{ amount: 1 }, { dmg: 0.3 }, { amount: 1 }, { area: 0.3 }, { cd: -0.2 }, { amount: 2 }, { dmg: 0.5 }],
  },
  demonblade: {
    name: '魔剣', icon: 'demonblade', elem: 'dark', color: '#c07cff', desc: '敵へ飛び、手元へ戻る魔剣を放つ。',
    base: { dmg: 1.8, cd: 1.6, amount: 1, area: 1, speed: 520, pierce: 999 },
    levels: [{ amount: 1 }, { dmg: 0.3 }, { speed: 0.2, area: 0.2 }, { amount: 1 }, { cd: -0.2 }, { dmg: 0.4 }, { amount: 2 }],
  },
};

// 進化（Lv8 武器 + 対応パッシブ所持で宝箱から出現）— ステージ15クリアで解放
export const EVOLUTIONS = {
  slashEvo: { from: 'slash', req: 'might', name: '神剣・天穿', icon: 'sword', color: '#ffffff', desc: '全周囲への二連斬撃と、飛翔する剣閃を放つ。',
    base: { dmg: 3.2, cd: 0.9, amount: 2, area: 1.6, pierce: 999, kb: 1.6, waves: 4 } },
  boltEvo: { from: 'bolt', req: 'haste', name: '魔導嵐', icon: 'orb', color: '#ff6a2a', desc: '途切れることのない追尾魔弾の嵐。着弾で小爆発。',
    base: { dmg: 1.6, cd: 0.22, amount: 1, area: 1, speed: 560, pierce: 2, explode: 40 } },
  daggerEvo: { from: 'dagger', req: 'swift', name: '千影刃', icon: 'dagger', color: '#a08cff', desc: '全方位へ無数の影の刃を放つ。',
    base: { dmg: 1.3, cd: 0.6, amount: 16, area: 1.1, speed: 720, pierce: 3 } },
  arrowEvo: { from: 'arrow', req: 'crit', name: '天穹神弓', icon: 'bow', color: '#7affb8', desc: '命中時に3本へ分裂する神の矢。会心率+20%。',
    base: { dmg: 2.4, cd: 0.9, amount: 4, area: 1.2, speed: 900, pierce: 6, split: 3, crit: 0.2 } },
  orbitEvo: { from: 'orbit', req: 'amount', name: '星環銀河', icon: 'star', color: '#fff6d0', desc: '逆回転する二重の星環を常時展開。',
    base: { dmg: 1.4, cd: 999, amount: 6, area: 1.5, speed: 3.8, dur: 999, pierce: 999, permanent: true, ring2: 4 } },
  auraEvo: { from: 'aura', req: 'vitality', name: '神域結界', icon: 'aura', color: '#ffffff', desc: '巨大な神域。敵を焼き、自身を癒やし続ける。',
    base: { dmg: 1.0, cd: 0.35, amount: 1, area: 1.9, pierce: 999, kb: true, heal: 0.003 } },
  lightningEvo: { from: 'lightning', req: 'area', name: '雷神の審判', icon: 'bolt', color: '#fff7a0', desc: '大量の落雷が連鎖し、敵陣を焼き払う。',
    base: { dmg: 3.0, cd: 1.0, amount: 6, area: 2.0, chain: 3 } },
  meteorEvo: { from: 'meteor', req: 'duration', name: '終焉の流星群', icon: 'meteor', color: '#ff3d1a', desc: '巨大隕石が絶え間なく降り注ぐ。',
    base: { dmg: 4.5, cd: 0.9, amount: 3, area: 1.6 } },
  frostEvo: { from: 'frost', req: 'armor', name: '絶対零度', icon: 'ice', color: '#e0fbff', desc: '氷槍が砕け散り、周囲を凍結させる。',
    base: { dmg: 2.4, cd: 0.9, amount: 4, area: 1.3, speed: 620, pierce: 12, freeze: 0.5, shatter: 60 } },
  gravityEvo: { from: 'gravity', req: 'magnet', name: '事象の地平', icon: 'gravity', color: '#7a2aff', desc: '巨大な特異点が敵を呑み込み、最後に崩壊する。',
    base: { dmg: 1.0, cd: 3.5, amount: 2, area: 2.2, dur: 3.5, speed: 40, implode: 8 } },
  familiarEvo: { from: 'familiar', req: 'luck', name: '精霊王の軍勢', icon: 'spirit', color: '#ffe0ff', desc: '精霊王とその眷属が敵を蹂躙する。',
    base: { dmg: 2.2, cd: 0.45, amount: 6, area: 1.6, speed: 340 } },
  skullEvo: { from: 'skull', req: 'regen', name: '冥府の大行進', icon: 'skull', color: '#7cff9a', desc: '怨霊の大群が円を描いて進軍し、命を奪う。',
    base: { dmg: 2.4, cd: 1.1, amount: 10, area: 1.5, speed: 300, drain: 0.002 } },
  axeEvo: { from: 'axe', req: 'wisdom', name: '断罪の大戦斧', icon: 'axe', color: '#ffb36b', desc: '巨大な戦斧が螺旋を描いて飛び回る。',
    base: { dmg: 4.0, cd: 1.0, amount: 4, area: 1.7, speed: 1, pierce: 999, spiral: true } },
};

export const PASSIVES = {
  might: { name: '力の紋章', icon: 'p_might', max: 5, desc: '与ダメージ +10%', mods: { dmg: 0.1 } },
  haste: { name: '時の砂', icon: 'p_haste', max: 5, desc: 'クールダウン -7%', mods: { haste: 0.07 } },
  area: { name: '拡がる魔法陣', icon: 'p_area', max: 5, desc: '効果範囲 +10%', mods: { area: 0.1 } },
  amount: { name: '双子の指輪', icon: 'p_amount', max: 3, desc: '弾数 +1', mods: { amount: 1 } },
  swift: { name: '疾風の靴', icon: 'p_swift', max: 5, desc: '移動速度 +8%', mods: { move: 0.08 } },
  vitality: { name: '生命の果実', icon: 'p_vitality', max: 5, desc: '最大HP +15%', mods: { hpMul: 0.15 } },
  regen: { name: '再生の苔', icon: 'p_regen', max: 5, desc: '毎秒HP 0.3% 回復', mods: { regen: 0.003 } },
  armor: { name: '鋼の盾', icon: 'p_armor', max: 5, desc: '被ダメージ -5%', mods: { armor: 0.05 } },
  magnet: { name: '星の磁石', icon: 'p_magnet', max: 5, desc: '回収範囲 +30%', mods: { magnet: 0.3 } },
  crit: { name: '鷹の眼', icon: 'p_crit', max: 5, desc: '会心率 +5%、会心ダメージ +15%', mods: { crit: 0.05, critDmg: 0.15 } },
  wisdom: { name: '叡智の書', icon: 'p_wisdom', max: 5, desc: '獲得経験値 +10%', mods: { xpMul: 0.1 } },
  luck: { name: '四つ葉', icon: 'p_luck', max: 5, desc: '幸運 +10%（ドロップ・上位会心）', mods: { luck: 0.1 } },
  duration: { name: '永遠の砂時計', icon: 'p_duration', max: 5, desc: '効果持続 +10%、弾速 +5%', mods: { duration: 0.1, projSpeed: 0.05 } },
};

export const MAX_WEAPON_SLOTS = 6;
export const MAX_PASSIVE_SLOTS = 6;
export const WEAPON_MAX_LV = 8;

/** Lv の差分記述を日本語に */
export function describeLevel(d) {
  if (!d) return '';
  const parts = [];
  if (d.desc) parts.push(d.desc);
  if (d.dmg) parts.push('ダメージ +' + Math.round(d.dmg * 100) + '%');
  if (d.amount) parts.push('弾数 +' + d.amount);
  if (d.area) parts.push('範囲 +' + Math.round(d.area * 100) + '%');
  if (d.cd) parts.push('クールダウン ' + Math.round(d.cd * 100) + '%');
  if (d.pierce) parts.push('貫通 +' + (d.pierce >= 99 ? '∞' : d.pierce));
  if (d.speed) parts.push('速度 +' + Math.round(d.speed * 100) + '%');
  if (d.dur) parts.push('持続 +' + d.dur + '秒');
  if (d.chain) parts.push('連鎖 +' + d.chain);
  if (d.freeze) parts.push('凍結率 +' + Math.round(d.freeze * 100) + '%');
  if (d.stun) parts.push('スタン +' + d.stun + '秒');
  if (d.crit) parts.push('会心率 +' + Math.round(d.crit * 100) + '%');
  if (d.permanent && !d.desc) parts.push('常時展開');
  return parts.join(' / ');
}

/** 武器パラメータを Lv から算出 */
export function weaponParams(id, lv) {
  const evo = EVOLUTIONS[id];
  if (evo) return Object.assign({ evolved: true }, evo.base);
  const w = WEAPONS[id];
  const p = Object.assign({}, w.base);
  let dmgAdd = 0, areaAdd = 0, speedAdd = 0, cdMul = 1;
  for (let i = 0; i < lv - 1 && i < w.levels.length; i++) {
    const d = w.levels[i];
    if (d.dmg) dmgAdd += d.dmg;
    if (d.area) areaAdd += d.area;
    if (d.speed) speedAdd += d.speed;
    if (d.cd) cdMul *= 1 + d.cd;
    if (d.amount) p.amount = (p.amount || 0) + d.amount;
    if (d.pierce) p.pierce = (p.pierce || 0) + d.pierce;
    if (d.dur) p.dur = (p.dur || 0) + d.dur;
    if (d.chain) p.chain = (p.chain || 0) + d.chain;
    if (d.freeze) p.freeze = (p.freeze || 0) + d.freeze;
    if (d.stun) p.stun = (p.stun || 0) + d.stun;
    if (d.crit) p.crit = (p.crit || 0) + d.crit;
    if (d.permanent) p.permanent = true;
    if (d.kb === true) p.kb = true;
  }
  p.dmg = w.base.dmg * (1 + dmgAdd);
  p.area = (w.base.area || 1) * (1 + areaAdd);
  if (w.base.speed) p.speed = w.base.speed * (1 + speedAdd);
  p.cd = w.base.cd * cdMul;
  return p;
}

export function evolutionFor(weaponId) {
  for (const k in EVOLUTIONS) if (EVOLUTIONS[k].from === weaponId) return k;
  return null;
}
export function skillName(id) {
  return (WEAPONS[id] && WEAPONS[id].name) || (EVOLUTIONS[id] && EVOLUTIONS[id].name) || (PASSIVES[id] && PASSIVES[id].name) || id;
}
