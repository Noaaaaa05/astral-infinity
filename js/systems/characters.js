// =============================================================
// キャラクター育成：レベルアップ・限界突破・選択
// =============================================================
import { CHAR_BY_ID } from '../data/characters.js';
import { tierOf } from '../data/rarity.js';
import { getGold, spendGold } from '../state/state.js';
import { charLevelCap, levelUpCost, MAX_LB, LB_STONE_COST } from './stats.js';
import { trackMission } from './missions.js';

export function levelUp(state, charId, times = 1) {
  const e = state.characters[charId];
  if (!e) return { ok: false, error: '未所持のキャラクターです。' };
  let n = 0;
  const cap = charLevelCap(e.lb);
  while (n < times && e.lv < cap) {
    const c = levelUpCost(e.lv);
    if (!getGold(state).gte(c)) break;
    spendGold(state, c);
    e.lv++; n++;
  }
  if (!n) return { ok: false, error: e.lv >= cap ? 'レベル上限です。限界突破で上限を解放できます。' : 'ゴールドが不足しています。' };
  trackMission(state, 'upgrade', 1);
  return { ok: true, levels: n, lv: e.lv };
}

/** 最大まで上げられる回数 */
export function maxAffordableLevels(state, charId) {
  const e = state.characters[charId];
  if (!e) return 0;
  let g = getGold(state), lv = e.lv, n = 0;
  const cap = charLevelCap(e.lb);
  while (lv < cap && n < 200) {
    const c = levelUpCost(lv);
    if (!g.gte(c)) break;
    g = g.sub(c); lv++; n++;
  }
  return n;
}

export function lbStoneCost(charId) { return LB_STONE_COST[tierOf(CHAR_BY_ID[charId].rarity)]; }

/** 限界突破：欠片1つ、または覚醒石で代替 */
export function limitBreak(state, charId, useStones = false) {
  const e = state.characters[charId];
  if (!e) return { ok: false, error: '未所持のキャラクターです。' };
  if (e.lb >= MAX_LB) return { ok: false, error: '限界突破は最大です。' };
  if (!useStones) {
    if (!(e.shards > 0)) return { ok: false, error: '欠片がありません（同じキャラを召喚すると入手）。' };
    e.shards--;
  } else {
    const c = lbStoneCost(charId);
    if ((state.currencies.awaken || 0) < c) return { ok: false, error: '覚醒石が不足しています（必要 ' + c + '）。' };
    state.currencies.awaken -= c;
  }
  e.lb++;
  state.stats.limitBreaks = (state.stats.limitBreaks || 0) + 1;
  return { ok: true, lb: e.lb };
}

export function selectChar(state, charId) {
  if (!state.characters[charId]) return false;
  state.selectedChar = charId;
  state.characters[charId].isNew = false;
  return true;
}
