// =============================================================
// ゲーム状態（セーブデータの形）と移行処理
//   巨大になりうる値（ゴールド・最大ダメージ）は BigNum の [m, e] で保存。
// =============================================================
import { BigNum } from '../core/bignum.js';
import { SAVE_VERSION } from '../core/storage.js';
import { STARTER_CHAR } from '../data/characters.js';

export function createDefaultState() {
  const now = Date.now();
  return {
    version: SAVE_VERSION,
    createdAt: now,
    lastSaveAt: now,
    playTime: 0,
    currencies: {
      diamond: 3000, // 初期配布（序盤からガチャを楽しめるように）
      gold: [5, 2], // 500
      stone: 0,
      awaken: 0,
      summonPt: 0,
    },
    characters: { [STARTER_CHAR]: { lv: 1, lb: 0, obtainedAt: now, isNew: false } },
    selectedChar: STARTER_CHAR,
    equipment: { items: [], nextUid: 1, equipped: { weapon: null, head: null, body: null, hands: null, feet: null, acc: null } },
    progress: { maxStage: 0, cleared: {}, seenFeatures: {}, hiddenUnlocked: {}, lastStage: 1 },
    gacha: { pity: { char: 0, weapon: 0, armor: 0 }, history: [], txSeq: 0 },
    missions: {
      daily: { key: '', progress: {}, claimed: {} },
      weekly: { key: '', progress: {}, claimed: {} },
      achClaimed: {},
    },
    login: { lastDay: '', streak: 0, cycleDay: 0, pendingClaim: false, totalDays: 0 },
    shop: { day: '', bought: {} },
    stats: {
      totalKills: 0, bossKills: 0, gachaPulls: 0, maxDamage: [0, 0], maxBattleLevel: 0, evolutions: 0, godCrits: 0,
      totalBattles: 0, totalClears: 0, eliteKills: 0, goldgobKills: 0, hiddenKills: 0, maxEnhance: 0, dashes: 0, ultsUsed: 0,
      limitBreaks: 0, dismantled: 0, bestTimes: {},
    },
    codex: { enemies: {}, bosses: {}, equip: {}, chars: {}, elites: {} },
    titles: { owned: [], equipped: null },
    battle: { active: null, claimed: [] },
    tutorial: { intro: false, battleHint: false },
    settings: {
      quality: 'high', fps: 60, effects: 1, dmgNumbers: true, shake: true, flashReduce: false,
      bgm: 0.55, se: 0.8, notation: 'jp', joystick: 'float', autoSkipGacha: false, useAssets: true,
      lowLoad: false, shakeLevel: 1, // 低負荷モード・画面揺れの強さ（1＝標準、0.5＝弱）
    },
    pendingUnlocks: [],
  };
}

/** 旧バージョンのセーブを最新形式へ。欠けたキーは既定値で補完する。 */
export function migrate(st) {
  const def = createDefaultState();
  const out = mergeDefaults(st, def);
  // バージョン別の変換はここに追加していく
  // if (out.version < 2) { ... }
  out.version = SAVE_VERSION;
  // 整合性の修復
  if (!out.characters[out.selectedChar]) out.selectedChar = Object.keys(out.characters)[0] || STARTER_CHAR;
  if (!out.characters[STARTER_CHAR] && Object.keys(out.characters).length === 0) out.characters[STARTER_CHAR] = { lv: 1, lb: 0, obtainedAt: Date.now() };
  if (!Number.isFinite(out.currencies.diamond) || out.currencies.diamond < 0) out.currencies.diamond = 0;
  const ids = new Set(out.equipment.items.map((i) => i.uid));
  for (const k in out.equipment.equipped) if (out.equipment.equipped[k] && !ids.has(out.equipment.equipped[k])) out.equipment.equipped[k] = null;
  out.battle.active = null; // 中断された戦闘は無効
  return out;
}

function mergeDefaults(src, def) {
  if (Array.isArray(def)) return Array.isArray(src) ? src : def;
  if (def && typeof def === 'object') {
    const o = (src && typeof src === 'object' && !Array.isArray(src)) ? src : {};
    for (const k in def) {
      if (!(k in o)) o[k] = def[k];
      else if (def[k] && typeof def[k] === 'object' && !Array.isArray(def[k]) && Object.keys(def[k]).length) o[k] = mergeDefaults(o[k], def[k]);
    }
    return o;
  }
  return src === undefined ? def : src;
}

// ---- 通貨ヘルパー ----
export function getGold(st) { return BigNum.from(st.currencies.gold); }
export function addGold(st, v) { st.currencies.gold = getGold(st).add(v).toJSON(); }
export function canAffordGold(st, v) { return getGold(st).gte(v); }
export function spendGold(st, v) {
  if (!canAffordGold(st, v)) return false;
  st.currencies.gold = getGold(st).sub(v).toJSON();
  return true;
}
export function addCurrency(st, key, amount) {
  if (key === 'gold') return addGold(st, amount);
  st.currencies[key] = Math.max(0, Math.floor((st.currencies[key] || 0) + amount));
}
export function applyReward(st, r) {
  if (!r) return;
  for (const k of ['diamond', 'stone', 'awaken', 'summonPt']) if (r[k]) addCurrency(st, k, r[k]);
  if (r.gold) addGold(st, r.gold);
}
export function recordMaxDamage(st, big) {
  const cur = BigNum.from(st.stats.maxDamage);
  if (BigNum.from(big).gt(cur)) { st.stats.maxDamage = BigNum.from(big).toJSON(); return true; }
  return false;
}
