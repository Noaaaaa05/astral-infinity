// =============================================================
// ガチャシステム（ゲーム内通貨「ダイヤ」のみ。現実のお金は一切使用しない）
//
// 【通常排出率】 N 40% / R 28% / SR 18% / SSR 9% / UR 3.5% / LR 1.2% / MR 0.25% / GR 0.049% / EX 0.001%
// 【10連の確定枠】 10連の10回目は、1〜9回目に SR 以上が1つも出ていない場合のみ
//                  「SR以上テーブル」（SR〜EX の重みを再正規化）で抽選する。
// 【天井】 UR以上が出ないまま 100 回目に到達すると、その1回は
//          「UR以上テーブル」（UR〜EX の重みを再正規化）で抽選する。
//          UR以上が出た時点（通常・確定どちらでも）で天井カウントは 0 に戻る。
//          天井カウントはガチャ種類ごとに独立。
// =============================================================
import { rng as defaultRng } from '../core/rng.js';
import { tableAtLeast, tierOf, RARITIES } from '../data/rarity.js';
import { CHARACTERS, CHAR_BY_ID } from '../data/characters.js';
import { EQUIP_BASES, ARMOR_SLOTS } from '../data/equipment.js';
import { isUnlocked, isReached, isImplemented, FEATURE_BY_ID } from '../data/unlocks.js';
import { createItem, INVENTORY_CAP } from './equipment.js';
import { MAX_LB } from './stats.js';
import { trackMission } from './missions.js';

export const COST_SINGLE = 300;
export const COST_TEN = 3000;
export const PITY_LIMIT = 100;
export const PITY_MIN_TIER = 4; // UR
export const TEN_GUARANTEE_TIER = 2; // SR
export const HISTORY_CAP = 300;

export const BANNERS = [
  { id: 'char', name: '英雄召喚', sub: 'キャラクターガチャ', kind: 'char', feature: 'gachaChar', pityKey: 'char', color: '#b47cff',
    desc: '全31種の英雄から召喚。重複したキャラは限界突破用の「欠片」、限界突破MAX後は覚醒石に変換されます。' },
  { id: 'weapon', name: '神器召喚', sub: '武器ガチャ', kind: 'equip', slots: ['weapon'], feature: 'gachaWeapon', pityKey: 'weapon', color: '#ffcf3f',
    desc: '剣・大剣・短剣・槍・弓・杖・魔導書・鎌・魔法陣の全81種から召喚。' },
  { id: 'armor', name: '聖装召喚', sub: '防具・装飾ガチャ', kind: 'equip', slots: ARMOR_SLOTS, feature: 'gachaArmor', pityKey: 'armor', color: '#4fb6ff',
    desc: '頭・胴・腕・足・装飾の全45種から召喚。' },
  { id: 'relic', name: '神遺物召喚', sub: '神遺物ガチャ', kind: 'relic', feature: 'gachaRelic', pityKey: 'relic', color: '#ff3d6e', desc: '神々の遺物を召喚する。' },
  { id: 'element', name: '属性召喚', sub: '属性別ガチャ', kind: 'element', feature: 'gachaElement', pityKey: 'element', color: '#5fe38f', desc: '特定属性の排出率がアップ。' },
  { id: 'special', name: '神域召喚', sub: '特殊ガチャ', kind: 'special', feature: null, pityKey: 'special', color: '#ffffff', phase: 3,
    desc: '高難易度コンテンツ攻略後に解放される特殊ガチャ。', unlockText: '難易度「神域」ステージ20クリアで解放' },
];
export const BANNER_BY_ID = Object.fromEntries(BANNERS.map((b) => [b.id, b]));

export function bannerStatus(state, b) {
  if (b.phase && b.phase > 1) return { usable: false, implemented: false, reason: b.unlockText };
  const f = FEATURE_BY_ID[b.feature];
  if (!isImplemented(b.feature)) return { usable: false, implemented: false, reason: 'ステージ' + f.stage + 'クリアで解放' };
  if (!isReached(state, b.feature)) return { usable: false, implemented: true, reason: 'ステージ' + f.stage + 'クリアで解放' };
  return { usable: true, implemented: true };
}

export function rollRarity(rng, minTier = 0) {
  const { list, total } = tableAtLeast(minTier);
  let r = rng() * total;
  for (const it of list) { r -= it.weight; if (r < 0) return it.id; }
  return list[list.length - 1].id;
}

function poolFor(banner, rarity) {
  if (banner.kind === 'char') return CHARACTERS.filter((c) => c.rarity === rarity);
  return EQUIP_BASES.filter((e) => e.rarity === rarity && banner.slots.includes(e.slot));
}

/**
 * 抽選本体（状態を変更しない純粋関数部分）
 * @returns {Array<{rarity: string, reason: string|null}>} と最終天井カウント
 */
export function drawRarities(count, startPity, rng) {
  const out = [];
  let pity = startPity;
  let hasSR = false;
  for (let i = 0; i < count; i++) {
    const n = pity + 1;
    let minTier = 0, reason = null;
    if (n >= PITY_LIMIT) { minTier = PITY_MIN_TIER; reason = 'pity'; }
    else if (count === 10 && i === 9 && !hasSR) { minTier = TEN_GUARANTEE_TIER; reason = 'guarantee'; }
    const r = rollRarity(rng, minTier);
    const t = tierOf(r);
    if (t >= TEN_GUARANTEE_TIER) hasSR = true;
    pity = t >= PITY_MIN_TIER ? 0 : n;
    out.push({ rarity: r, reason });
  }
  return { results: out, pity };
}

export function canPull(state, bannerId, count) {
  const b = BANNER_BY_ID[bannerId];
  if (!b) return { ok: false, error: '不明なガチャです。' };
  const st = bannerStatus(state, b);
  if (!st.usable) return { ok: false, error: st.implemented ? st.reason : 'このガチャは開発中です。' };
  if (count === 10 && !isUnlocked(state, 'gacha10')) return { ok: false, error: '10連ガチャはステージ10クリアで解放されます。', locked10: true };
  if (count !== 1 && count !== 10) return { ok: false, error: '不正な回数です。' };
  const cost = count === 10 ? COST_TEN : COST_SINGLE;
  if ((state.currencies.diamond || 0) < cost) return { ok: false, error: 'ダイヤが不足しています。', short: cost - (state.currencies.diamond || 0), noDiamond: true };
  if (b.kind === 'equip' && state.equipment.items.length + count > INVENTORY_CAP) return { ok: false, error: '装備の所持数が上限（' + INVENTORY_CAP + '）です。分解して枠を空けてください。', full: true };
  return { ok: true, cost };
}

/**
 * ガチャを引く。ダイヤ消費・アイテム付与・天井更新・履歴記録をすべて同期的に行い、
 * 呼び出し側は直後にセーブする（演出中にリロードしても二重取得・取りこぼしが起きない）。
 */
export function pull(state, bannerId, count, rng = defaultRng) {
  const chk = canPull(state, bannerId, count);
  if (!chk.ok) return chk;
  const b = BANNER_BY_ID[bannerId];
  state.currencies.diamond -= chk.cost;
  const key = b.pityKey;
  const startPity = state.gacha.pity[key] || 0;
  const drawn = drawRarities(count, startPity, rng);
  state.gacha.pity[key] = drawn.pity;
  state.gacha.txSeq = (state.gacha.txSeq || 0) + 1;
  const results = [];
  for (const d of drawn.results) {
    const pool = poolFor(b, d.rarity);
    const pick = pool[Math.floor(rng() * pool.length)];
    if (b.kind === 'char') results.push(Object.assign(grantCharacter(state, pick.id), { reason: d.reason }));
    else {
      const item = createItem(pick.id, rng, { source: 'gacha' });
      state.equipment.items.push(item);
      const isNew = !state.codex.equip[pick.id];
      state.codex.equip[pick.id] = (state.codex.equip[pick.id] || 0) + 1;
      results.push({ kind: 'equip', id: pick.id, uid: item.uid, rarity: d.rarity, isNew, reason: d.reason });
    }
  }
  state.currencies.summonPt = (state.currencies.summonPt || 0) + count;
  state.stats.gachaPulls = (state.stats.gachaPulls || 0) + count;
  trackMission(state, 'gacha', count);
  state.gacha.history.unshift({ t: Date.now(), banner: bannerId, n: count, r: results.map((r) => [r.kind === 'char' ? 'c' : 'e', r.id, r.rarity, r.reason ? 1 : 0]) });
  if (state.gacha.history.length > HISTORY_CAP) state.gacha.history.length = HISTORY_CAP;
  return { ok: true, results, cost: chk.cost, tx: state.gacha.txSeq, bannerId };
}

export const DUPE_AWAKEN = [2, 4, 8, 15, 30, 60, 120, 250, 500];

/** キャラ付与（新規 / 重複→欠片 / 限界突破MAX→覚醒石） */
export function grantCharacter(state, charId) {
  const d = CHAR_BY_ID[charId];
  const t = tierOf(d.rarity);
  const ent = state.characters[charId];
  state.codex.chars[charId] = true;
  if (!ent) {
    state.characters[charId] = { lv: 1, lb: 0, shards: 0, obtainedAt: Date.now(), isNew: true };
    return { kind: 'char', id: charId, rarity: d.rarity, isNew: true };
  }
  ent.shards = ent.shards || 0;
  if (ent.lb + ent.shards < MAX_LB) {
    ent.shards += 1;
    return { kind: 'char', id: charId, rarity: d.rarity, isNew: false, dupe: 'shard' };
  }
  const aw = DUPE_AWAKEN[t];
  state.currencies.awaken = (state.currencies.awaken || 0) + aw;
  return { kind: 'char', id: charId, rarity: d.rarity, isNew: false, dupe: 'awaken', awaken: aw };
}

// ---- 交換所（召喚の証による確実な入手手段） ----
export const EXCHANGE_COST = { SR: 25, SSR: 60, UR: 150, LR: 300, MR: 600, GR: 1200, EX: 2000 };
export function exchangeCharacter(state, charId) {
  const d = CHAR_BY_ID[charId];
  if (!d) return { ok: false, error: '不明なキャラクターです。' };
  const cost = EXCHANGE_COST[d.rarity];
  if (!cost) return { ok: false, error: 'このレアリティは交換対象外です。' };
  if ((state.currencies.summonPt || 0) < cost) return { ok: false, error: '召喚の証が不足しています（必要 ' + cost + '）。' };
  state.currencies.summonPt -= cost;
  const r = grantCharacter(state, charId);
  return { ok: true, result: r, cost };
}

/** 排出率の説明用テーブル */
export function rateTable() {
  return RARITIES.map((r) => ({ id: r.id, rate: r.rate }));
}
