// テスト共通ヘルパー
import { createDefaultState, migrate } from '../../js/state/state.js';
import { makeRng } from '../../js/core/rng.js';

/** 新規セーブ相当の状態（maxStage 等を上書き可） */
export function freshState(over = {}) {
  const st = migrate(createDefaultState());
  if (over.maxStage !== undefined) st.progress.maxStage = over.maxStage;
  if (over.diamond !== undefined) st.currencies.diamond = over.diamond;
  if (over.gold !== undefined) st.currencies.gold = over.gold;
  if (over.stone !== undefined) st.currencies.stone = over.stone;
  return st;
}
export const seeded = (s = 42) => makeRng(s);
/** 常に同じ値を返す乱数（境界テスト用） */
export const constRng = (v) => () => v;

/** localStorage 互換のメモリストア */
export function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}
