// =============================================================
// 装備データ
//   スロット：武器 / 頭 / 胴 / 腕 / 足 / 装飾
//   主ステータス（割合）＋ランダム追加能力（サブ）＋固有能力（SSR以上）＋セット効果（SR以上）
// =============================================================
import { RARITIES } from './rarity.js';

export const SLOTS = [
  { id: 'weapon', name: '武器' },
  { id: 'head', name: '頭' },
  { id: 'body', name: '胴' },
  { id: 'hands', name: '腕' },
  { id: 'feet', name: '足' },
  { id: 'acc', name: '装飾' },
];
export const SLOT_BY_ID = Object.fromEntries(SLOTS.map((s) => [s.id, s]));
export const ARMOR_SLOTS = ['head', 'body', 'hands', 'feet', 'acc'];

export const WEAPON_TYPES = {
  sword: { name: '剣', perk: { area: 0.05 }, perkDesc: '範囲 +5%' },
  greatsword: { name: '大剣', perk: { dmg: 0.1, haste: -0.04 }, perkDesc: '与ダメ +10% / CD +4%' },
  dagger: { name: '短剣', perk: { crit: 0.05 }, perkDesc: '会心率 +5%' },
  spear: { name: '槍', perk: { area: 0.08 }, perkDesc: '範囲 +8%' },
  bow: { name: '弓', perk: { projSpeed: 0.15, crit: 0.02 }, perkDesc: '弾速 +15% / 会心率 +2%' },
  staff: { name: '杖', perk: { haste: 0.05 }, perkDesc: 'クールダウン -5%' },
  tome: { name: '魔導書', perk: { duration: 0.1 }, perkDesc: '効果持続 +10%' },
  scythe: { name: '鎌', perk: { critDmg: 0.15 }, perkDesc: '会心ダメージ +15%' },
  circle: { name: '魔法陣', perk: { area: 0.1 }, perkDesc: '範囲 +10%' },
};
export const WEAPON_TYPE_IDS = Object.keys(WEAPON_TYPES);

// 各タイプ × レアリティ（N..EX）の名称
const NAMES = {
  sword: '錆びた剣|鋼のロングソード|騎士団の長剣|星鋼剣ステラ|煌焔剣フランベル|天魔剣ディアボロス|星界剣オリオンブレード|創世剣ジェネシス|終焉剣ラグナ・ゼロ',
  greatsword: '木こりの大剣|鉄塊の大剣|戦士の両手剣|巨人殺しの大剣|紅蓮大剣ヴォルカニカ|覇王剣カイザーエッジ|星砕きの大剣|原初大剣アルケー|虚無大剣ニヒル',
  dagger: '果物ナイフ|鋼の短剣|暗殺者の刃|月影の短剣|雷閃短刀イカヅチ|死神の双刃|星喰らいの短剣|創世の針|終焉刃ゼロ・エッジ',
  spear: '木の槍|鋼の槍|竜騎兵の槍|疾風槍ゲイル|雷霆槍ケラウノス|竜王槍ドラグーン|天穿の神槍|創世槍アクシス|終焉槍ヴォイドランス',
  bow: '狩人の弓|鋼の弓|森の長弓|風詠みの弓|天翔弓アルテミア|月神弓セレーネ|星界弓アストラ|創世弓オーロラ|終焉弓エンドレイン',
  staff: '木の杖|魔術師の杖|賢者の杖|星屑の杖|紅蓮杖フレイヤ|天魔杖ルシフェル|星界杖コスモス|創世杖アルファ|終焉杖オメガ',
  tome: '古い手帳|入門魔導書|賢者の魔導書|星詠みの書|禁呪書グリモワール|天啓の聖典|星界の写本|創世記|終焉の黙示録',
  scythe: '草刈り鎌|鋼の鎌|墓守の大鎌|月蝕の大鎌|冥府鎌タナトス|魂狩りの大鎌|星喰いの大鎌|創世鎌エデン|終焉鎌ネクロ・ゼロ',
  circle: '落書きの魔法陣|基礎魔法陣|五芒魔法陣|星辰魔法陣|天球魔法陣|神聖魔法陣セフィラ|星界魔法陣コスモグラフ|創世魔法陣アルケミア|終焉魔法陣ゼロ・サークル',
  head: '布の頭巾|革の兜|騎士の兜|星詠みの冠|焔竜の兜|覇王の冠|星界の宝冠|創世の神冠|終焉の冠',
  body: '布の服|革の鎧|騎士の鎧|聖銀の鎧|竜鱗の鎧|天魔の鎧|星界の神衣|創世の羽衣|終焉の黒衣',
  hands: '布の手袋|革の小手|騎士の籠手|疾風の籠手|雷神の籠手|覇王の籠手|星界の籠手|創世の御手|終焉の手甲',
  feet: '布の靴|革のブーツ|騎士の脚甲|疾風のブーツ|天馬の靴|覇王の脚甲|星界の靴|創世の翼靴|終焉の足音',
  acc: '銅の指輪|銀の指輪|魔石の首飾り|星の護符|竜の宝珠|熾天の指輪|星界の宝玉|創世の聖印|終焉の欠片',
};

// 名称に含まれる語から属性を推定（武器のみ）
function guessElem(name, i) {
  if (/焔|紅蓮|炎|ヴォルカ|フラン/.test(name)) return 'fire';
  if (/雷|イカヅチ|ケラウノス/.test(name)) return 'thunder';
  if (/風|疾風|ゲイル|森|アルテミア/.test(name)) return 'wind';
  if (/氷|月|セレーネ/.test(name)) return 'ice';
  if (/天|聖|創世|星|セフィラ|ジェネシス|オーロラ|アルファ/.test(name)) return 'light';
  if (/魔|冥|死|終焉|虚無|深淵|ゼロ|タナトス|魂|ニヒル|オメガ|ルシフェル/.test(name)) return 'dark';
  return i >= 2 ? ['fire', 'ice', 'thunder', 'wind', 'light', 'dark'][i % 6] : null;
}

// ---- 装備ベース一覧（図鑑・抽選の母集団） ----
export const EQUIP_BASES = [];
for (const t of WEAPON_TYPE_IDS) {
  NAMES[t].split('|').forEach((name, i) => {
    EQUIP_BASES.push({ id: 'w_' + t + '_' + i, slot: 'weapon', wtype: t, rarity: RARITIES[i].id, name, elem: guessElem(name, i) });
  });
}
for (const s of ARMOR_SLOTS) {
  NAMES[s].split('|').forEach((name, i) => {
    EQUIP_BASES.push({ id: 'a_' + s + '_' + i, slot: s, rarity: RARITIES[i].id, name, elem: null });
  });
}
export const EQUIP_BY_ID = Object.fromEntries(EQUIP_BASES.map((b) => [b.id, b]));

// ---- 主ステータス ----
const RS = [1, 1.6, 2.5, 4, 6, 9, 13.5, 20, 30];
export const MAIN_STAT = {
  weapon: { stat: 'atkPct', base: 0.2, perLv: 0.1 },
  head: { stat: 'hpPct', base: 0.16, perLv: 0.1 },
  body: { stat: 'defPct', base: 0.2, perLv: 0.1 },
  hands: { stat: 'atkPct', base: 0.08, perLv: 0.1 },
  feet: { stat: 'move', base: 0.03, perLv: 0.03, flat: [0.03, 0.04, 0.05, 0.06, 0.07, 0.08, 0.09, 0.1, 0.12] },
  acc: { stat: 'critDmg', base: 0.1, perLv: 0.08 },
};
export function mainStatValue(slot, tier, lv) {
  const m = MAIN_STAT[slot];
  const base = m.flat ? m.flat[tier] : m.base * RS[tier];
  return base * (1 + m.perLv * lv);
}

export const MAX_ENHANCE = [10, 15, 20, 25, 30, 40, 50, 60, 80];
export const DISMANTLE_YIELD = [ // [gold, stone, awaken]
  [60, 2, 0], [150, 5, 0], [400, 12, 1], [1200, 30, 3], [3500, 70, 8], [9000, 150, 20], [25000, 350, 50], [80000, 800, 120], [250000, 2000, 400],
];

// ---- サブステータス ----
export const SUBSTATS = {
  atkPct: { name: '攻撃力', min: 0.04, max: 0.08, pct: true },
  hpPct: { name: 'HP', min: 0.05, max: 0.1, pct: true },
  defPct: { name: '防御力', min: 0.05, max: 0.1, pct: true },
  crit: { name: '会心率', min: 0.015, max: 0.03, pct: true },
  critDmg: { name: '会心ダメージ', min: 0.05, max: 0.12, pct: true },
  haste: { name: 'クールダウン短縮', min: 0.012, max: 0.028, pct: true },
  area: { name: '効果範囲', min: 0.03, max: 0.06, pct: true },
  move: { name: '移動速度', min: 0.012, max: 0.025, pct: true },
  magnet: { name: '回収範囲', min: 0.05, max: 0.12, pct: true },
  xpMul: { name: '経験値', min: 0.03, max: 0.07, pct: true },
  goldMul: { name: 'ゴールド獲得', min: 0.05, max: 0.12, pct: true },
  luck: { name: '幸運', min: 0.03, max: 0.07, pct: true },
  elemDmg: { name: '属性ダメージ', min: 0.04, max: 0.09, pct: true },
  bossDmg: { name: 'ボスダメージ', min: 0.05, max: 0.12, pct: true },
  duration: { name: '効果持続', min: 0.03, max: 0.07, pct: true },
  lifesteal: { name: '吸血', min: 0.002, max: 0.005, pct: true, minTier: 3 },
  regen: { name: '毎秒回復', min: 0.0008, max: 0.0018, pct: true, minTier: 3 },
};
export const SUBSTAT_IDS = Object.keys(SUBSTATS);
export const SUB_COUNT = [0, 1, 2, 3, 3, 4, 4, 5, 5];
export const subScale = (tier) => Math.sqrt(RS[tier]);

// ---- 固有能力（SSR 以上） ----
export const UNIQUES = {
  u_explode: { name: '爆裂の刻印', desc: '撃破時 8% で爆発', special: { explodeOnKill: 0.08 } },
  u_critbolt: { name: '雷鳴の加護', desc: '会心時 15% で追加落雷', special: { critBolt: 0.15 } },
  u_nova: { name: '反撃の波動', desc: '被弾時に周囲へ衝撃波', special: { hurtNova: 1 } },
  u_move: { name: '疾駆の誓い', desc: '移動中 与ダメージ +15%', special: { moveDmg: 0.15 } },
  u_boss: { name: '巨獣狩り', desc: 'ボスへのダメージ +30%', mods: { bossDmg: 0.3 } },
  u_dashcrit: { name: '見切り', desc: '回避後3秒間 会心率 +30%', special: { dashCrit: 0.3 } },
  u_fullhp: { name: '万全の構え', desc: 'HP90%以上で与ダメージ +25%', special: { fullHpDmg: 0.25 } },
  u_amount: { name: '分裂魔法', desc: '弾数 +1', mods: { amount: 1 } },
  u_xp: { name: '叡智の泉', desc: '経験値 +20%', mods: { xpMul: 0.2 } },
  u_diamond: { name: '輝石の導き', desc: '戦闘中のダイヤ獲得 +15%', mods: { diamondMul: 0.15 } },
  u_shield: { name: '守護の結晶', desc: '15秒ごとに攻撃を1回無効化', special: { shieldEvery: 15 } },
  u_vamp: { name: '血の契約', desc: '吸血 +1.5%', mods: { lifesteal: 0.015 } },
  u_ult: { name: '覇気', desc: '必殺技ゲージ増加 +25%', mods: { ultCharge: 0.25 } },
  u_god: { name: '神々の悪戯', desc: '超会心・極会心・神会心の発生率上昇', mods: { superCrit: 0.08, godCrit: 0.05 } },
  u_area: { name: '大魔法陣', desc: '効果範囲 +20%', mods: { area: 0.2 } },
};
export const UNIQUE_IDS = Object.keys(UNIQUES);

// ---- セット効果（SR 以上） ----
export const SETS = {
  star: { name: '星詠み', color: '#9fb0ff', b2: { mods: { crit: 0.08 }, desc: '会心率 +8%' }, b4: { mods: { superCrit: 0.08 }, desc: '超会心発生率 +8%' } },
  dragon: { name: '竜鱗', color: '#5fe38f', b2: { mods: { hpMul: 0.2 }, desc: '最大HP +20%' }, b4: { mods: { armor: 0.12 }, desc: '被ダメージ -12%' } },
  gale: { name: '疾風', color: '#7af0d8', b2: { mods: { move: 0.08 }, desc: '移動速度 +8%' }, b4: { mods: { dashCd: 0.3, dashCharges: 1 }, desc: '回避CD -30%、回避回数 +1' } },
  arcane: { name: '魔導', color: '#b06bff', b2: { mods: { haste: 0.06 }, desc: 'クールダウン -6%' }, b4: { mods: { amount: 1 }, desc: '弾数 +1' } },
  gold: { name: '黄金', color: '#ffcf3f', b2: { mods: { goldMul: 0.2 }, desc: 'ゴールド獲得 +20%' }, b4: { mods: { luck: 0.2, diamondMul: 0.1 }, desc: '幸運 +20%、ダイヤ獲得 +10%' } },
  fury: { name: '狂戦', color: '#ff5a5a', b2: { mods: { atkPct: 0.15 }, desc: '攻撃力 +15%' }, b4: { special: { lowHpDmg: 0.3 }, desc: 'HPが減るほど与ダメージ上昇（最大 +30%）' } },
  holy: { name: '聖光', color: '#fff0a0', b2: { mods: { regen: 0.003 }, desc: '毎秒HP 0.3% 回復' }, b4: { special: { shieldEvery: 12 }, desc: '12秒ごとに攻撃を1回無効化' } },
  abyss: { name: '深淵', color: '#ff3d6e', b2: { mods: { critDmg: 0.3 }, desc: '会心ダメージ +30%' }, b4: { special: { explodeOnKill: 0.08 }, desc: '撃破時 8% で爆発' } },
};
export const SET_IDS = Object.keys(SETS);

export const STAT_LABEL = {
  atkPct: '攻撃力', hpPct: 'HP', defPct: '防御力', crit: '会心率', critDmg: '会心ダメージ', haste: 'クールダウン短縮',
  area: '効果範囲', move: '移動速度', magnet: '回収範囲', xpMul: '経験値', goldMul: 'ゴールド獲得', luck: '幸運',
  elemDmg: '属性ダメージ', bossDmg: 'ボスダメージ', duration: '効果持続', lifesteal: '吸血', regen: '毎秒回復',
  amount: '弾数', dmg: '与ダメージ', armor: '被ダメージ軽減', hpMul: '最大HP', defMul: '防御力', dashCd: '回避CD短縮',
  dashCharges: '回避回数', diamondMul: 'ダイヤ獲得', superCrit: '超会心率', godCrit: '神会心率', ultCharge: '必殺ゲージ',
  projSpeed: '弾速', summonDmg: '召喚ダメージ', summons: '召喚数', freezeChance: '凍結率', chain: '連鎖', pierce: '貫通', allMul: '全能力',
};
