// =============================================================
// ミッション・実績・ログインボーナス
//   受取済みフラグをセーブに保持し、二重受取を防止する。
// =============================================================
import { BigNum } from '../core/bignum.js';
import { dayKey, weekKey } from '../core/util.js';
import { DAILY_MISSIONS, WEEKLY_MISSIONS, ACHIEVEMENTS, LOGIN_REWARDS } from '../data/missions.js';
import { applyReward } from '../state/state.js';
import { CHAR_BY_ID } from '../data/characters.js';

/** 日付・週が変わっていればリセット */
export function refreshPeriods(state, now = new Date()) {
  const m = state.missions;
  const dk = dayKey(now), wk = weekKey(now);
  if (m.daily.key !== dk) m.daily = { key: dk, progress: {}, claimed: {}, allDoneCounted: false };
  if (m.weekly.key !== wk) m.weekly = { key: wk, progress: {}, claimed: {} };
}

export function trackMission(state, key, n = 1) {
  refreshPeriods(state);
  const m = state.missions;
  m.daily.progress[key] = (m.daily.progress[key] || 0) + n;
  m.weekly.progress[key] = (m.weekly.progress[key] || 0) + n;
  // デイリー全達成を週間カウントへ（1日1回）
  if (key !== 'dailyAll' && !m.daily.allDoneCounted && DAILY_MISSIONS.every((d) => (m.daily.progress[d.key] || 0) >= d.target)) {
    m.daily.allDoneCounted = true;
    m.weekly.progress.dailyAll = (m.weekly.progress.dailyAll || 0) + 1;
  }
}

export function missionList(state, type) {
  refreshPeriods(state);
  const defs = type === 'daily' ? DAILY_MISSIONS : WEEKLY_MISSIONS;
  const box = state.missions[type];
  return defs.map((d) => {
    const p = Math.min(d.target, box.progress[d.key] || 0);
    return { def: d, progress: p, done: p >= d.target, claimed: !!box.claimed[d.id] };
  });
}

export function claimMission(state, type, id) {
  const list = missionList(state, type);
  const it = list.find((x) => x.def.id === id);
  if (!it || !it.done || it.claimed) return null;
  state.missions[type].claimed[id] = true;
  applyReward(state, it.def.reward);
  return it.def.reward;
}

// ---- 実績 ----
export function statValue(state, stat) {
  const s = state.stats;
  switch (stat) {
    case 'maxStage': return state.progress.maxStage || 0;
    case 'charsOwned': return Object.keys(state.characters).length;
    case 'maxDamageLog': { const b = BigNum.from(s.maxDamage); return b.isZero() ? 0 : Math.floor(b.log10()); }
    case 'loginDays': return state.login.totalDays || 0;
    case 'maxLbChars': return Object.keys(state.characters).filter((id) => CHAR_BY_ID[id] && state.characters[id].lb >= 5).length;
    default: return s[stat] || 0;
  }
}

export function achievementList(state) {
  return ACHIEVEMENTS.map((a) => {
    const v = statValue(state, a.stat);
    return { def: a, value: v, done: v >= a.target, claimed: !!state.missions.achClaimed[a.id] };
  });
}

export function claimAchievement(state, id) {
  const it = achievementList(state).find((x) => x.def.id === id);
  if (!it || !it.done || it.claimed) return null;
  state.missions.achClaimed[id] = true;
  applyReward(state, it.def.reward);
  if (it.def.title && !state.titles.owned.includes(it.def.title)) {
    state.titles.owned.push(it.def.title);
    if (!state.titles.equipped) state.titles.equipped = it.def.title;
  }
  return it.def.reward;
}

export function claimableCount(state) {
  let n = 0;
  for (const t of ['daily', 'weekly']) n += missionList(state, t).filter((x) => x.done && !x.claimed).length;
  n += achievementList(state).filter((x) => x.done && !x.claimed).length;
  if (state.login.pendingClaim) n++;
  return n;
}

export function claimAll(state) {
  const total = { diamond: 0, gold: 0, stone: 0, awaken: 0 };
  const add = (r) => { if (!r) return; for (const k in total) if (r[k]) total[k] += r[k]; };
  for (const t of ['daily', 'weekly']) for (const x of missionList(state, t)) if (x.done && !x.claimed) add(claimMission(state, t, x.def.id));
  for (const x of achievementList(state)) if (x.done && !x.claimed) add(claimAchievement(state, x.def.id));
  return total;
}

// ---- ログインボーナス ----
/** 起動時に呼ぶ。日付が変わっていれば受取待ちにする。 */
export function checkLogin(state, now = new Date()) {
  const dk = dayKey(now);
  const L = state.login;
  if (L.lastDay === dk) return false;
  const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  L.streak = L.lastDay === dayKey(y) ? (L.streak || 0) + 1 : 1;
  L.lastDay = dk;
  L.totalDays = (L.totalDays || 0) + 1;
  L.cycleDay = ((L.cycleDay || 0) % LOGIN_REWARDS.length) + 1;
  L.pendingClaim = true;
  trackMission(state, 'login', 1);
  return true;
}
export function claimLogin(state) {
  const L = state.login;
  if (!L.pendingClaim) return null;
  L.pendingClaim = false;
  const r = LOGIN_REWARDS[(L.cycleDay - 1 + LOGIN_REWARDS.length) % LOGIN_REWARDS.length];
  applyReward(state, r);
  return r;
}
