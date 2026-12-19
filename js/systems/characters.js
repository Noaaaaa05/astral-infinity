// =============================================================
// キャラクター育成：レベルアップ・限界突破・選択
// =============================================================
import { CHAR_BY_ID, STARTER_CHAR } from '../data/characters.js';
import { isDeployable } from '../data/charMotions.js';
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
  if (!isDeployable(charId)) return false; // 戦闘モーションの修正版待ち（js/data/charMotions.js）
  state.selectedChar = charId;
  state.characters[charId].isNew = false;
  return true;
}

/**
 * 実際に出撃するキャラ。選択中のキャラが戦闘モーションの修正版待ちなら、所持している出撃できるキャラ
 * （まずは最初のキャラ＝リオ）で出撃する。セーブの「選択中のキャラ」は書き換えない
 * （修正版が入れば、そのまま元のキャラで出撃できる）。
 */
export function deployChar(state) {
  const sel = state.selectedChar;
  if (state.characters[sel] && isDeployable(sel)) return sel;
  if (state.characters[STARTER_CHAR] && isDeployable(STARTER_CHAR)) return STARTER_CHAR;
  return Object.keys(state.characters).find((id) => CHAR_BY_ID[id] && isDeployable(id)) || sel;
}
