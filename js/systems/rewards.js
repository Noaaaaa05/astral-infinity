// =============================================================
// 戦闘報酬の計算と付与
//   battleId による二重付与防止。初回クリア・ボス初討伐・隠しボス・ドロップ・機能解放を処理。
// =============================================================
import { BigNum } from '../core/bignum.js';
import { rng as defaultRng } from '../core/rng.js';
import { STAGE_BY_ID, stageScale } from '../data/stages.js';
import { BOSSES } from '../data/enemies.js';
import { GIANT_BOSSES } from '../data/giantBosses.js';
import { ELITE_MONSTERS } from '../data/eliteMonsters.js';
import { newlyReached } from '../data/unlocks.js';
import { addGold, recordMaxDamage } from '../state/state.js';
import { rollDrop, createItem, INVENTORY_CAP, dismantleYield, itemTier } from './equipment.js';
import { trackMission } from './missions.js';

export const REWARD = {
  firstClear: 150,
  hiddenFirstClear: 1000,
  bossFirstKill: 300,
  hiddenBossFirst: 3000,
  hiddenBossRepeat: 500,
  // 巨大ボス（神域討伐）：初討伐・再討伐のダイヤ、覚醒石
  giantFirstKill: 500,
  giantRepeat: 40,
  giantAwakenFirst: 8,
  giantAwakenRepeat: 2,
  // 強敵モンスター（強敵討伐）：初討伐・再討伐のダイヤ、覚醒石（巨大ボスより控えめ）
  eliteFirstKill: 200,
  eliteRepeat: 20,
  eliteAwakenFirst: 3,
  eliteAwakenRepeat: 1,
};

/**
 * 巨大ボスの戦利品：同じ格の通常ステージより 8 段先の出やすさで抽選し、格 minTier（1＝R、2＝SR）以上が出るまで引き直す。
 *   既存のドロップ表（dropWeights・rollDrop）はそのまま使う
 */
export function giantDrop(n, rng, minTier) {
  let it = null;
  for (let i = 0; i < 40; i++) { it = rollDrop(n + 8, rng); if (itemTier(it) >= minTier) break; }
  return it;
}
/** 強敵の戦利品：同じ格の通常ステージより 4 段先の出やすさで、R 以上が出るまで引き直す（既存のドロップ表を使う） */
export function eliteDrop(n, rng) {
  let it = null;
  for (let i = 0; i < 40; i++) { it = rollDrop(n + 4, rng); if (itemTier(it) >= 1) break; }
  return it;
}
export function repeatDiamonds(n) { return Math.min(50, 10 + Math.round(n * 2)); }

/**
 * @param {object} state
 * @param {object} sum 戦闘サマリ（battle/engine.js の summary()）
 */
export function applyBattleResult(state, sum, rng = defaultRng) {
  if (!sum || !sum.battleId) return { ok: false, error: 'invalid' };
  if (state.battle.claimed.includes(sum.battleId)) return { ok: false, duplicate: true };
  state.battle.claimed.push(sum.battleId);
  if (state.battle.claimed.length > 30) state.battle.claimed.splice(0, state.battle.claimed.length - 30);
  state.battle.active = null;

  const stage = STAGE_BY_ID[String(sum.stageId)];
  const n = stage.hidden ? 10 : stage.num;
  const sc = stageScale(n);
  const cleared = !!sum.cleared;
  const prevRec = state.progress.cleared[String(stage.id)];
  const firstClear = cleared && !prevRec;
  const out = { cleared, firstClear, gold: BigNum.ZERO, diamond: 0, stone: 0, awaken: 0, items: [], converted: null, lines: [], unlocks: [], newHidden: [], rare: [], giant: null, eliteMon: null };
  // 巨大ボス：その戦闘で倒した巨大ボス（ステージの巨大ボスと一致するときだけ）
  const giantId = stage.giant && sum.giantKilled && sum.giantKilled === stage.giantBoss && GIANT_BOSSES[sum.giantKilled] ? sum.giantKilled : null;
  const giantFirst = !!giantId && !state.codex.bosses[giantId];
  // 強敵モンスター：その戦闘で倒した強敵（ステージの強敵と一致するときだけ）。報酬は battleId で 1 回だけ
  if (!state.codex.elites) state.codex.elites = {};
  const eliteId = stage.eliteMon && sum.eliteMonKilled && sum.eliteMonKilled === stage.eliteBoss && ELITE_MONSTERS[sum.eliteMonKilled] ? sum.eliteMonKilled : null;
  const eliteFirst = !!eliteId && !state.codex.elites[eliteId];

  // --- ゴールド ---
  const goldBase = (sum.goldCollected || 0) + (sum.kills || 0) * 0.8 + (cleared ? 120 : 30);
  out.gold = sc.gold.mul(goldBase * (1 + (sum.goldMul || 0)) * (cleared ? 1 : 0.6)).floor();
  // --- ダイヤ ---
  let dia = Math.floor(sum.diamondsCollected || 0);
  if (dia) out.lines.push({ label: '戦闘中に獲得', diamond: dia });
  if (cleared) {
    if (firstClear) { const v = stage.hidden ? REWARD.hiddenFirstClear : REWARD.firstClear; dia += v; out.lines.push({ label: '初回クリア報酬', diamond: v }); }
    else { const v = repeatDiamonds(n); dia += v; out.lines.push({ label: 'クリア報酬', diamond: v }); }
  }
  if (sum.bossKilled && BOSSES[sum.bossKilled] && !BOSSES[sum.bossKilled].hidden) {
    const first = !state.codex.bosses[sum.bossKilled];
    if (first) { dia += REWARD.bossFirstKill; out.lines.push({ label: 'ボス初討伐', diamond: REWARD.bossFirstKill }); }
  }
  if (sum.hiddenKilled) {
    const first = !state.codex.bosses[sum.hiddenKilled];
    const v = first ? REWARD.hiddenBossFirst : REWARD.hiddenBossRepeat;
    dia += v; out.lines.push({ label: first ? '隠しボス初討伐！' : '隠しボス討伐', diamond: v });
  }
  if (giantId) {
    const v = giantFirst ? REWARD.giantFirstKill : REWARD.giantRepeat;
    dia += v; out.lines.push({ label: giantFirst ? '巨大ボス初討伐！' : '巨大ボス討伐', diamond: v });
    out.giant = { id: giantId, first: giantFirst };
  }
  if (eliteId) {
    const v = eliteFirst ? REWARD.eliteFirstKill : REWARD.eliteRepeat;
    dia += v; out.lines.push({ label: eliteFirst ? '強敵初討伐！' : '強敵討伐', diamond: v });
    out.eliteMon = { id: eliteId, first: eliteFirst };
  }
  out.diamond = dia;
  // --- 強化石・覚醒石 ---
  out.stone = Math.floor(((sum.kills || 0) / 30 + (sum.eliteKills || 0) * 2 + (sum.bossKilled ? 10 : 0) + (cleared ? 5 : 1)) * (1 + n * 0.08));
  if (sum.bossKilled) out.awaken += state.codex.bosses[sum.bossKilled] ? 1 : 5;
  if (sum.hiddenKilled) out.awaken += 10;
  if (giantId) { out.stone += Math.round(15 * (1 + n * 0.08)); out.awaken += giantFirst ? REWARD.giantAwakenFirst : REWARD.giantAwakenRepeat; }
  if (eliteId) { out.stone += Math.round(6 * (1 + n * 0.08)); out.awaken += eliteFirst ? REWARD.eliteAwakenFirst : REWARD.eliteAwakenRepeat; }

  // --- 装備ドロップ ---
  const equipOpen = (state.progress.maxStage || 0) >= 3 || (cleared && n >= 3);
  if (equipOpen) {
    let cnt = (cleared ? 1 : 0) + Math.floor((sum.eliteKills || 0) * 0.35 + rng()) + (sum.bossKilled ? 2 : 0) + (sum.hiddenKilled ? 3 : 0);
    cnt = Math.min(8, cnt);
    for (let i = 0; i < cnt; i++) out.items.push(rollDrop(n, rng, (sum.bossKilled || sum.hiddenKilled) && i >= cnt - 2 ? 1 : 0));
    if (firstClear && n === 3) out.items.unshift(createItem('w_sword_1', rng, { source: 'gift' }), createItem('a_body_1', rng, { source: 'gift' }));
  }
  // 巨大ボスの戦利品：2〜3 個（格が上がりやすい）。初討伐は格がさらに上がりやすいレアドロップを 1 個（リザルトで演出）
  if (giantId) {
    const k = giantFirst ? 3 : 2;
    for (let i = 0; i < k; i++) out.items.push(giantDrop(n, rng, 1));
    if (giantFirst) { const it = giantDrop(n, rng, 2); out.items.push(it); out.rare.push(it); }
  }
  // 強敵の戦利品：初討伐は R 以上を 1 個（リザルトで演出）、再討伐は 50% で 1 個
  if (eliteId && equipOpen) {
    if (eliteFirst) { const it = eliteDrop(n, rng); out.items.push(it); out.rare.push(it); }
    else if (rng() < 0.5) out.items.push(eliteDrop(n, rng));
  }

  // --- 付与 ---
  addGold(state, out.gold);
  state.currencies.diamond += out.diamond;
  state.currencies.stone = (state.currencies.stone || 0) + out.stone;
  state.currencies.awaken = (state.currencies.awaken || 0) + out.awaken;
  const conv = { gold: 0, stone: 0, count: 0 };
  for (const it of out.items) {
    if (state.equipment.items.length >= INVENTORY_CAP) {
      const y = dismantleYield(it); conv.gold += y.gold; conv.stone += y.stone; conv.count++;
      continue;
    }
    state.equipment.items.push(it);
    state.codex.equip[it.baseId] = (state.codex.equip[it.baseId] || 0) + 1;
  }
  if (conv.count) { addGold(state, conv.gold); state.currencies.stone += conv.stone; out.converted = conv; }

  // --- 進行 ---
  const prevMax = state.progress.maxStage || 0;
  if (cleared) {
    const rec = prevRec || { clears: 0, bestTime: null, firstAt: Date.now() };
    rec.clears++;
    if (rec.bestTime === null || sum.time < rec.bestTime) rec.bestTime = Math.round(sum.time);
    state.progress.cleared[String(stage.id)] = rec;
    // 神域討伐（巨大ボス）・強敵討伐は通常ステージの進行（最高到達・前回のステージ）を変えない
    if (!stage.hidden && !stage.giant && !stage.eliteMon && stage.num > prevMax) state.progress.maxStage = stage.num;
    state.progress.lastStage = stage.hidden || stage.giant || stage.eliteMon ? state.progress.lastStage : Math.min(stage.num + 1, 20);
  }
  const reached = newlyReached(prevMax, state.progress.maxStage);
  for (const f of reached) { out.unlocks.push(f.id); if (!state.pendingUnlocks.includes(f.id)) state.pendingUnlocks.push(f.id); }

  // --- 統計・図鑑・ミッション ---
  const S = state.stats;
  S.totalBattles++; if (cleared) S.totalClears++;
  S.totalKills += sum.kills || 0;
  S.eliteKills += sum.eliteKills || 0;
  S.goldgobKills += sum.goldgobKills || 0;
  S.maxBattleLevel = Math.max(S.maxBattleLevel || 0, sum.level || 0);
  S.evolutions += sum.evolutions || 0;
  S.godCrits += sum.godCrits || 0;
  S.dashes += sum.dashes || 0;
  S.ultsUsed += sum.ults || 0;
  if (sum.maxHit) recordMaxDamage(state, sum.maxHit);
  if (sum.bossKilled) { S.bossKills++; state.codex.bosses[sum.bossKilled] = (state.codex.bosses[sum.bossKilled] || 0) + 1; }
  if (sum.hiddenKilled) { S.hiddenKills++; S.bossKills++; state.codex.bosses[sum.hiddenKilled] = (state.codex.bosses[sum.hiddenKilled] || 0) + 1; }
  if (giantId) { S.bossKills++; S.giantKills = (S.giantKills || 0) + 1; state.codex.bosses[giantId] = (state.codex.bosses[giantId] || 0) + 1; }
  if (eliteId) { S.eliteMonKills = (S.eliteMonKills || 0) + 1; state.codex.elites[eliteId] = (state.codex.elites[eliteId] || 0) + 1; }
  for (const k in sum.enemyKills || {}) state.codex.enemies[k] = (state.codex.enemies[k] || 0) + sum.enemyKills[k];
  trackMission(state, 'kills', sum.kills || 0);
  if (cleared) trackMission(state, 'clears', 1);
  if (sum.bossKilled || sum.hiddenKilled || giantId) trackMission(state, 'boss', 1);
  if (sum.ults) trackMission(state, 'ults', sum.ults);

  // --- 隠しステージ発見 ---
  if (!state.progress.hiddenUnlocked.h1 && (S.goldgobKills >= 5 || S.hiddenKills >= 1)) {
    state.progress.hiddenUnlocked.h1 = true;
    out.newHidden.push('h1');
  }
  return Object.assign({ ok: true }, out);
}
