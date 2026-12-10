// =============================================================
// ステータス計算
//   キャラ基礎値 × Lv × 限界突破 × 装備 × 図鑑ボーナス → 戦闘用ステータス
//   攻撃力・HP・防御は BigNum（インフレ対応）、その他の補正は number。
// =============================================================
import { BigNum } from '../core/bignum.js';
import { CHAR_BY_ID, CLASSES, BASE_STATS } from '../data/characters.js';
import { RARITY_BY_ID, tierOf } from '../data/rarity.js';
import { EQUIP_BY_ID, WEAPON_TYPES, SETS, UNIQUES, mainStatValue } from '../data/equipment.js';

export const MAX_LB = 5;
export const charLevelCap = (lb) => 30 + lb * 10;
export const charLvMul = (lv) => (1 + 0.12 * (lv - 1)) * Math.pow(1.025, lv - 1);
export const lbMul = (lb) => 1 + 0.15 * lb;

/** キャラLvアップに必要なゴールド（lv → lv+1） */
export function levelUpCost(lv) {
  return BigNum.fromNumber(40).mul(BigNum.fromNumber(1.11).pow(lv - 1)).floor();
}
/** lv から n 回分の合計 */
export function levelUpCostN(lv, n) {
  return BigNum.geomSum(BigNum.fromNumber(40).mul(BigNum.fromNumber(1.11).pow(lv - 1)), 1.11, n).floor();
}

/** 限界突破に必要な覚醒石（同キャラ重複の代替） */
export const LB_STONE_COST = [5, 10, 20, 40, 80, 150, 300, 600, 1200];

// 図鑑（所持）ボーナス：所持キャラのレアリティに応じて全キャラの攻撃力・HPが上昇
const COLLECTION = [0.01, 0.015, 0.02, 0.03, 0.05, 0.08, 0.12, 0.18, 0.3];
export function collectionBonus(state) {
  let b = 0;
  for (const id in state.characters) {
    const d = CHAR_BY_ID[id];
    if (!d) continue;
    b += COLLECTION[tierOf(d.rarity)] * (1 + 0.2 * (state.characters[id].lb || 0));
  }
  return b;
}

export function charBaseStats(charId, entry) {
  const d = CHAR_BY_ID[charId];
  const r = RARITY_BY_ID[d.rarity].statMul;
  const c = CLASSES[d.cls];
  const lv = entry ? entry.lv : 1, lb = entry ? entry.lb : 0;
  const m = charLvMul(lv) * lbMul(lb) * r;
  return {
    hp: BigNum.fromNumber(BASE_STATS.hp * c.hp * m),
    atk: BigNum.fromNumber(BASE_STATS.atk * c.atk * m),
    def: BigNum.fromNumber(BASE_STATS.def * c.def * m),
    crit: BASE_STATS.crit + c.crit,
    critDmg: BASE_STATS.critDmg,
    move: c.move,
  };
}

function addMods(dst, mods) {
  if (!mods) return;
  for (const k in mods) dst[k] = (dst[k] || 0) + mods[k];
}
function addSpecial(dst, sp) {
  if (!sp) return;
  for (const k in sp) {
    if (k === 'shieldEvery') dst[k] = dst[k] ? Math.min(dst[k], sp[k]) : sp[k];
    else dst[k] = (dst[k] || 0) + sp[k];
  }
}

/** 1つの装備インスタンスのステータス寄与 */
export function itemMods(item) {
  const base = EQUIP_BY_ID[item.baseId];
  const mods = {};
  const special = {};
  if (!base) return { mods, special };
  const t = tierOf(base.rarity);
  const mv = mainStatValue(base.slot, t, item.lv || 0);
  mods[mainStatKey(base.slot)] = mv;
  for (const s of item.subs || []) mods[s.stat] = (mods[s.stat] || 0) + s.val;
  if (item.unique && UNIQUES[item.unique]) {
    addMods(mods, UNIQUES[item.unique].mods);
    addSpecial(special, UNIQUES[item.unique].special);
  }
  if (base.slot === 'weapon' && base.wtype) addMods(mods, WEAPON_TYPES[base.wtype].perk);
  return { mods, special };
}
export function mainStatKey(slot) {
  return { weapon: 'atkPct', head: 'hpPct', body: 'defPct', hands: 'atkPct', feet: 'move', acc: 'critDmg' }[slot];
}

/** 装備一式の集計 */
export function loadoutMods(state, charId, equippedOverride) {
  const eq = equippedOverride || state.equipment.equipped;
  const byUid = new Map(state.equipment.items.map((i) => [i.uid, i]));
  const mods = {}, special = {};
  const sets = {};
  const d = CHAR_BY_ID[charId];
  for (const slot in eq) {
    const it = eq[slot] ? byUid.get(eq[slot]) : null;
    if (!it) continue;
    const r = itemMods(it);
    addMods(mods, r.mods); addSpecial(special, r.special);
    if (it.set) sets[it.set] = (sets[it.set] || 0) + 1;
    const base = EQUIP_BY_ID[it.baseId];
    if (base && base.slot === 'weapon') {
      if (d && base.wtype === d.favored) mods.atkPct = (mods.atkPct || 0) + 0.25; // 得意武器
      if (d && base.elem && base.elem === d.element) mods.elemDmg = (mods.elemDmg || 0) + 0.2; // 属性一致
    }
  }
  const activeSets = [];
  for (const s in sets) {
    const def = SETS[s];
    if (!def) continue;
    if (sets[s] >= 2) { addMods(mods, def.b2.mods); addSpecial(special, def.b2.special); activeSets.push({ id: s, pieces: 2, desc: def.b2.desc }); }
    if (sets[s] >= 4) { addMods(mods, def.b4.mods); addSpecial(special, def.b4.special); activeSets.push({ id: s, pieces: 4, desc: def.b4.desc }); }
  }
  return { mods, special, sets, activeSets };
}

/**
 * 戦闘用の最終ステータス
 */
export function computeStats(state, charId, opts = {}) {
  charId = charId || state.selectedChar;
  const d = CHAR_BY_ID[charId];
  const entry = state.characters[charId] || { lv: 1, lb: 0 };
  const b = charBaseStats(charId, entry);
  const lo = opts.noEquip ? { mods: {}, special: {}, activeSets: [] } : loadoutMods(state, charId, opts.equipped);
  const m = Object.assign({}, lo.mods);
  const special = Object.assign({}, lo.special);
  addMods(m, d.passive.mods);
  addSpecial(special, d.passive.special);
  const coll = collectionBonus(state);
  const all = 1 + (m.allMul || 0);
  const atk = b.atk.mul((1 + (m.atkPct || 0)) * (1 + coll) * all);
  const hp = b.hp.mul((1 + (m.hpPct || 0)) * (1 + (m.hpMul || 0)) * (1 + coll) * all);
  const def = b.def.mul((1 + (m.defPct || 0)) * (1 + (m.defMul || 0)) * all);
  return {
    charId, element: d.element, weapon: d.weapon, ult: d.ult, rarity: d.rarity,
    atk, hp, def,
    move: b.move * (1 + (m.move || 0)) * (opts.noEquip ? 1 : 1),
    crit: b.crit + (m.crit || 0),
    critDmg: b.critDmg + (m.critDmg || 0),
    dmg: m.dmg || 0,
    haste: Math.min(0.6, m.haste || 0),
    area: m.area || 0,
    amount: Math.floor(m.amount || 0),
    duration: m.duration || 0,
    magnet: m.magnet || 0,
    xpMul: m.xpMul || 0,
    goldMul: m.goldMul || 0,
    luck: m.luck || 0,
    regen: m.regen || 0,
    armor: Math.min(0.7, m.armor || 0),
    lifesteal: Math.min(0.2, m.lifesteal || 0),
    dashCharges: 1 + Math.floor(m.dashCharges || 0),
    dashCd: Math.min(0.7, m.dashCd || 0),
    elemDmg: m.elemDmg || 0,
    bossDmg: m.bossDmg || 0,
    superCrit: m.superCrit || 0,
    godCrit: m.godCrit || 0,
    projSpeed: m.projSpeed || 0,
    ultCharge: m.ultCharge || 0,
    diamondMul: m.diamondMul || 0,
    summonDmg: m.summonDmg || 0,
    summons: Math.floor(m.summons || 0),
    freezeChance: m.freezeChance || 0,
    chain: Math.floor(m.chain || 0),
    pierce: Math.floor(m.pierce || 0),
    special,
    activeSets: lo.activeSets,
    collection: coll,
  };
}

/** 戦闘力 */
export function powerOf(s) {
  const off = (1 + Math.min(1, s.crit) * (s.critDmg - 1)) * (1 + s.dmg) * (1 + s.elemDmg * 0.5) / (1 - s.haste * 0.8);
  // 補助能力（ボス特効・持続・召喚・連鎖など）は攻撃寄与、吸血・回復・軽減は耐久寄与として小さく加味する
  const util = 1 + (s.bossDmg || 0) * 0.3 + (s.duration || 0) * 0.15 + (s.projSpeed || 0) * 0.05 + (s.superCrit || 0) * 2 + (s.godCrit || 0) * 5
    + (s.ultCharge || 0) * 0.1 + (s.summonDmg || 0) * 0.05 + (s.summons || 0) * 0.08 + (s.chain || 0) * 0.05 + (s.pierce || 0) * 0.04
    + (s.freezeChance || 0) * 0.3 + (s.xpMul || 0) * 0.08 + (s.luck || 0) * 0.08 + (s.magnet || 0) * 0.03 + (s.goldMul || 0) * 0.02 + (s.diamondMul || 0) * 0.02;
  const surv = 1 + (s.armor || 0) * 0.6 + (s.lifesteal || 0) * 3 + (s.regen || 0) * 20 + ((s.dashCharges || 1) - 1) * 0.05 + (s.dashCd || 0) * 0.1;
  const mobility = 1 + Math.max(0, (s.move || 1) - 1) * 0.5;
  return s.atk.mul(off * 8 * (1 + s.amount * 0.12 + s.area * 0.3) * util).add(s.hp.mul(0.5 * surv)).add(s.def.mul(3 * surv)).mul(mobility).floor();
}

export function charPower(state, charId) { return powerOf(computeStats(state, charId)); }
