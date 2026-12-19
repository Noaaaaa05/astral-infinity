// =============================================================
// ショップ（ゲーム内通貨のみ。現実のお金で購入する商品は存在しない）
//   日替わりで購入回数がリセットされる。
// =============================================================
import { BigNum } from '../core/bignum.js';
import { dayKey } from '../core/util.js';
import { stageScale } from '../data/stages.js';
import { addGold, getGold, spendGold, addCurrency } from '../state/state.js';

const goldScale = (st) => stageScale(Math.max(1, st.progress.maxStage || 1)).gold;

export const SHOP_ITEMS = [
  { id: 'free_dia', name: '本日の無料ダイヤ', desc: '毎日1回 受け取れます。', limit: 1, cost: null, give: () => ({ diamond: 50 }) },
  { id: 'free_gold', name: '本日の無料ゴールド', desc: '進行度に応じて量が増えます。', limit: 1, cost: null, give: (st) => ({ gold: goldScale(st).mul(1500).floor() }) },
  { id: 'gold_dia', name: 'ゴールドの大袋', desc: 'ダイヤでゴールドを購入。', limit: 5, cost: () => ({ diamond: 100 }), give: (st) => ({ gold: goldScale(st).mul(6000).floor() }) },
  { id: 'stone_gold', name: '強化石の箱', desc: 'ゴールドで強化石を購入。', limit: 5, cost: (st) => ({ gold: goldScale(st).mul(2500).floor() }), give: () => ({ stone: 30 }) },
  { id: 'stone_dia', name: '強化石の大箱', desc: 'ダイヤで強化石を購入。', limit: 3, cost: () => ({ diamond: 150 }), give: () => ({ stone: 80 }) },
  { id: 'awaken_dia', name: '覚醒石', desc: '限界突破の代替素材。', limit: 1, cost: () => ({ diamond: 500 }), give: () => ({ awaken: 10 }) },
];
export const SHOP_BY_ID = Object.fromEntries(SHOP_ITEMS.map((i) => [i.id, i]));

export function refreshShop(state, now = new Date()) {
  const k = dayKey(now);
  if (!state.shop || state.shop.day !== k) state.shop = { day: k, bought: {} };
}
export function boughtCount(state, id) { refreshShop(state); return state.shop.bought[id] || 0; }
export function hasFreeItem(state) {
  refreshShop(state);
  return SHOP_ITEMS.some((i) => !i.cost && boughtCount(state, i.id) < i.limit);
}

export function canBuy(state, id) {
  const it = SHOP_BY_ID[id];
  if (!it) return { ok: false, error: '不明な商品です。' };
  if (boughtCount(state, id) >= it.limit) return { ok: false, error: '本日の購入上限に達しました。' };
  const c = it.cost ? it.cost(state) : null;
  if (c && c.diamond && (state.currencies.diamond || 0) < c.diamond) return { ok: false, error: 'ダイヤが不足しています。', noDiamond: true };
  if (c && c.gold && !getGold(state).gte(c.gold)) return { ok: false, error: 'ゴールドが不足しています。' };
  return { ok: true, cost: c };
}

export function buy(state, id) {
  const chk = canBuy(state, id);
  if (!chk.ok) return chk;
  const it = SHOP_BY_ID[id];
  const c = chk.cost;
  if (c && c.diamond) state.currencies.diamond -= c.diamond;
  if (c && c.gold) spendGold(state, c.gold);
  const g = it.give(state);
  for (const k in g) {
    if (k === 'gold') addGold(state, g[k]);
    else addCurrency(state, k, g[k]);
  }
  state.shop.bought[id] = (state.shop.bought[id] || 0) + 1;
  return { ok: true, got: g };
}

export function priceOf(state, id) { const it = SHOP_BY_ID[id]; return it.cost ? it.cost(state) : null; }
export function giveOf(state, id) { return SHOP_BY_ID[id].give(state); }
export { BigNum };
