// =============================================================
// 装備システム：生成・強化・分解・一括分解・ロック・最適装備・比較
// =============================================================
import { BigNum } from '../core/bignum.js';
import { rng as defaultRng } from '../core/rng.js';
import { tierOf, RARITIES } from '../data/rarity.js';
import {
  EQUIP_BY_ID, EQUIP_BASES, SUBSTATS, SUBSTAT_IDS, SUB_COUNT, subScale, UNIQUE_IDS, SET_IDS,
  MAX_ENHANCE, DISMANTLE_YIELD, SLOTS,
} from '../data/equipment.js';
import { computeStats, powerOf } from './stats.js';
import { getGold, spendGold, addGold } from '../state/state.js';
import { trackMission } from './missions.js';

export const INVENTORY_CAP = 400;

function rollSub(stat, tier, rng) {
  const s = SUBSTATS[stat];
  return +(rng.range ? rng.range(s.min, s.max) : s.min + rng() * (s.max - s.min)) * subScale(tier);
}

let uidSeq = 0;
/** 装備インスタンス生成 */
export function createItem(baseId, rng = defaultRng, opts = {}) {
  const base = EQUIP_BY_ID[baseId];
  const t = tierOf(base.rarity);
  const r = rng;
  const subs = [];
  const pool = SUBSTAT_IDS.filter((k) => (SUBSTATS[k].minTier || 0) <= t);
  const n = SUB_COUNT[t];
  const used = new Set();
  for (let i = 0; i < n && pool.length; i++) {
    let k, guard = 0;
    do { k = pool[Math.floor(r() * pool.length)]; guard++; } while (used.has(k) && guard < 30);
    used.add(k);
    subs.push({ stat: k, val: round4(rollSub(k, t, r)) });
  }
  const item = {
    // 時刻 + 連番 + 乱数（同一ミリ秒・固定シードでも重複しない）
    uid: 'e' + Date.now().toString(36) + '_' + (uidSeq++).toString(36) + '_' + Math.floor(r() * 1e9).toString(36),
    baseId, lv: 0, subs,
    set: t >= 2 ? SET_IDS[Math.floor(r() * SET_IDS.length)] : null,
    unique: t >= 3 ? UNIQUE_IDS[Math.floor(r() * UNIQUE_IDS.length)] : null,
    locked: t >= 4, fav: false, isNew: true, src: opts.source || 'drop', at: Date.now(),
  };
  return item;
}
const round4 = (v) => Math.round(v * 10000) / 10000;

export function itemTier(item) { return tierOf(EQUIP_BY_ID[item.baseId].rarity); }
export function maxEnhance(item) { return MAX_ENHANCE[itemTier(item)]; }

/** 強化コスト（lv → lv+1） */
export function enhanceCost(item) {
  const t = itemTier(item);
  const lv = item.lv || 0;
  const gold = BigNum.fromNumber(100 * (1 + t * 0.6)).mul(BigNum.fromNumber(1.16).pow(lv)).floor();
  const stone = Math.ceil((1 + lv) * (1 + t * 0.5) * 0.8);
  return { gold, stone };
}

/** 強化（+5 ごとにサブステータスが1つ成長） */
export function enhance(state, uid, times = 1, rng = defaultRng) {
  const it = state.equipment.items.find((i) => i.uid === uid);
  if (!it) return { ok: false, error: '装備が見つかりません。' };
  let done = 0;
  const grown = [];
  for (let k = 0; k < times; k++) {
    if (it.lv >= maxEnhance(it)) break;
    const c = enhanceCost(it);
    if (!getGold(state).gte(c.gold) || (state.currencies.stone || 0) < c.stone) break;
    spendGold(state, c.gold);
    state.currencies.stone -= c.stone;
    it.lv += 1;
    done++;
    if (it.lv % 5 === 0 && it.subs.length) {
      const s = it.subs[Math.floor(rng() * it.subs.length)];
      const add = round4(rollSub(s.stat, itemTier(it), rng) * 0.6);
      s.val = round4(s.val + add);
      grown.push({ stat: s.stat, add });
    }
  }
  if (!done) {
    if (it.lv >= maxEnhance(it)) return { ok: false, error: '強化上限に達しています。' };
    return { ok: false, error: 'ゴールドまたは強化石が不足しています。' };
  }
  state.stats.maxEnhance = Math.max(state.stats.maxEnhance || 0, it.lv);
  trackMission(state, 'upgrade', 1);
  return { ok: true, levels: done, lv: it.lv, grown };
}

export function isEquipped(state, uid) {
  const eq = state.equipment.equipped;
  for (const k in eq) if (eq[k] === uid) return true;
  return false;
}

export function equip(state, uid) {
  const it = state.equipment.items.find((i) => i.uid === uid);
  if (!it) return false;
  state.equipment.equipped[EQUIP_BY_ID[it.baseId].slot] = uid;
  it.isNew = false;
  return true;
}
export function unequip(state, slot) { state.equipment.equipped[slot] = null; }

export function toggleLock(state, uid) {
  const it = state.equipment.items.find((i) => i.uid === uid);
  if (it) it.locked = !it.locked;
  return it ? it.locked : false;
}
export function toggleFav(state, uid) {
  const it = state.equipment.items.find((i) => i.uid === uid);
  if (it) it.fav = !it.fav;
  return it ? it.fav : false;
}

export function dismantleYield(item) {
  const t = itemTier(item);
  const y = DISMANTLE_YIELD[t];
  // 強化に使った分の一部を返却
  const lvBonus = 1 + (item.lv || 0) * 0.15;
  return { gold: Math.floor(y[0] * lvBonus), stone: Math.floor(y[1] * lvBonus), awaken: y[2] };
}

export function canDismantle(state, item) {
  return !item.locked && !item.fav && !isEquipped(state, item.uid);
}

export function dismantle(state, uids) {
  const set = new Set(uids);
  let gold = 0, stone = 0, awaken = 0, count = 0;
  state.equipment.items = state.equipment.items.filter((it) => {
    if (!set.has(it.uid) || !canDismantle(state, it)) return true;
    const y = dismantleYield(it);
    gold += y.gold; stone += y.stone; awaken += y.awaken; count++;
    return false;
  });
  addGold(state, gold);
  state.currencies.stone = (state.currencies.stone || 0) + stone;
  state.currencies.awaken = (state.currencies.awaken || 0) + awaken;
  state.stats.dismantled = (state.stats.dismantled || 0) + count;
  return { count, gold, stone, awaken };
}

/** 一括分解の対象（maxTier 以下・未ロック・非お気に入り・未装備） */
export function bulkTargets(state, maxTier) {
  return state.equipment.items.filter((it) => itemTier(it) <= maxTier && canDismantle(state, it));
}

/** 最適装備：各スロットで戦闘力が最大になる装備を選ぶ（貪欲法・2周） */
export function autoEquip(state, charId) {
  const eq = Object.assign({}, state.equipment.equipped);
  const items = state.equipment.items;
  for (let pass = 0; pass < 2; pass++) {
    for (const s of SLOTS) {
      const cands = items.filter((i) => EQUIP_BY_ID[i.baseId].slot === s.id);
      if (!cands.length) continue;
      let best = eq[s.id], bestP = null, bestKey = -1;
      for (const c of [null].concat(cands)) {
        const trial = Object.assign({}, eq, { [s.id]: c ? c.uid : null });
        const p = powerOf(computeStats(state, charId, { equipped: trial }));
        // 同戦闘力なら「装備あり > なし」「高レア > 低レア」「高強化 > 低強化」を優先
        const key = c ? 1 + itemTier(c) * 1000 + (c.lv || 0) : 0;
        if (!bestP || p.gt(bestP) || (p.eq(bestP) && key > bestKey)) { bestP = p; best = c ? c.uid : null; bestKey = key; }
      }
      eq[s.id] = best;
    }
  }
  const changed = Object.keys(eq).some((k) => eq[k] !== state.equipment.equipped[k]);
  state.equipment.equipped = eq;
  return changed;
}

/** 装備比較：候補を装備した場合の戦闘力差 */
export function compareItem(state, charId, uid) {
  const it = state.equipment.items.find((i) => i.uid === uid);
  if (!it) return null;
  const slot = EQUIP_BY_ID[it.baseId].slot;
  const cur = powerOf(computeStats(state, charId));
  const trial = Object.assign({}, state.equipment.equipped, { [slot]: uid });
  const next = powerOf(computeStats(state, charId, { equipped: trial }));
  return { cur, next, diff: next.sub(cur), slot };
}

// ---- ドロップ ----
/** ステージ番号に応じたドロップのレアリティ重み */
export function dropWeights(stage, bonusTier = 0) {
  const s = Math.max(1, stage);
  const w = [
    Math.max(10, 58 - s * 1.6), 30, 9 + s * 0.6, 1.6 + s * 0.12, 0.25 + s * 0.035, 0.05 + s * 0.008, 0.008 + s * 0.0015, 0, 0,
  ];
  if (bonusTier > 0) { for (let i = 0; i < bonusTier; i++) { w.shift(); w.push(0); } w[0] = Math.max(w[0], 1); }
  return w;
}
export function rollDrop(stage, rng = defaultRng, bonusTier = 0, slotFilter = null) {
  const w = dropWeights(stage, bonusTier);
  let total = w.reduce((a, b) => a + b, 0);
  let r = rng() * total, tier = 0;
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) { tier = i; break; } }
  const rar = RARITIES[tier].id;
  const pool = EQUIP_BASES.filter((b) => b.rarity === rar && (!slotFilter || slotFilter.includes(b.slot)));
  const base = pool[Math.floor(rng() * pool.length)];
  return createItem(base.id, rng, { source: 'drop' });
}

export function sortItems(items, mode) {
  const arr = items.slice();
  if (mode === 'rarity') arr.sort((a, b) => itemTier(b) - itemTier(a) || b.lv - a.lv || (b.at || 0) - (a.at || 0));
  else if (mode === 'level') arr.sort((a, b) => b.lv - a.lv || itemTier(b) - itemTier(a));
  else if (mode === 'new') arr.sort((a, b) => (b.at || 0) - (a.at || 0));
  return arr;
}
