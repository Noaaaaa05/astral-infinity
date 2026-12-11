import test from 'node:test';
import assert from 'node:assert/strict';
import { RARITIES, TOTAL_WEIGHT, tierOf } from '../../js/data/rarity.js';
import { rollRarity, drawRarities, pull, canPull, grantCharacter, exchangeCharacter, BANNERS, bannerStatus,
  COST_SINGLE, COST_TEN, PITY_LIMIT, PITY_MIN_TIER } from '../../js/systems/gacha.js';
import { MAX_LB } from '../../js/systems/stats.js';
import { CHARACTERS } from '../../js/data/characters.js';
import { freshState, seeded, constRng } from './helpers.mjs';

const SPEC = { N: 40, R: 28, SR: 18, SSR: 9, UR: 3.5, LR: 1.2, MR: 0.25, GR: 0.049, EX: 0.001 };

test('排出率テーブルが仕様どおり（合計100%）', () => {
  const ids = RARITIES.map((r) => r.id);
  assert.deepEqual(ids, Object.keys(SPEC));
  let sum = 0;
  for (const r of RARITIES) {
    assert.ok(Math.abs(r.rate - SPEC[r.id]) < 1e-9, r.id + ' rate');
    sum += r.weight;
  }
  assert.equal(sum, TOTAL_WEIGHT);
});

test('実抽選の分布が表示確率と一致（200万回）', () => {
  const rng = seeded(7);
  const N = 2000000;
  const c = {};
  for (let i = 0; i < N; i++) { const r = rollRarity(rng); c[r] = (c[r] || 0) + 1; }
  for (const id of ['N', 'R', 'SR', 'SSR', 'UR', 'LR', 'MR']) {
    const p = SPEC[id] / 100;
    const sd = Math.sqrt(N * p * (1 - p));
    assert.ok(Math.abs((c[id] || 0) - N * p) < 5 * sd, `${id}: ${c[id]} vs ${N * p}`);
  }
  // GR / EX は極低確率だが 0 ではない（期待値 980 / 20）
  assert.ok((c.GR || 0) > 800 && (c.GR || 0) < 1200, 'GR ' + c.GR);
  assert.ok((c.EX || 0) >= 5 && (c.EX || 0) <= 45, 'EX ' + c.EX);
});

test('10連：1〜9回目にSR以上がなければ10回目はSR以上', () => {
  const { results } = drawRarities(10, 0, constRng(0)); // 常に最低レア
  assert.equal(results.slice(0, 9).every((r) => r.rarity === 'N'), true);
  assert.ok(tierOf(results[9].rarity) >= 2);
  assert.equal(results[9].reason, 'guarantee');
});

test('10連：既にSR以上が出ていれば確定枠は通常抽選', () => {
  let k = 0;
  const rng = () => (k++ === 0 ? 0.99 : 0); // 1回目に高レア
  const { results } = drawRarities(10, 0, rng);
  assert.ok(tierOf(results[0].rarity) >= 2);
  assert.equal(results[9].reason, null);
  assert.equal(results[9].rarity, 'N');
});

test('天井：100回目は必ずUR以上・天井カウントがリセット', () => {
  const r = drawRarities(1, PITY_LIMIT - 1, constRng(0));
  assert.ok(tierOf(r.results[0].rarity) >= PITY_MIN_TIER);
  assert.equal(r.results[0].reason, 'pity');
  assert.equal(r.pity, 0);
  // 99回目までは確定しない
  const r2 = drawRarities(1, PITY_LIMIT - 2, constRng(0));
  assert.equal(r2.results[0].rarity, 'N');
  assert.equal(r2.pity, PITY_LIMIT - 1);
});

test('天井：長期抽選でUR以上の間隔が100を超えない', () => {
  const rng = seeded(99);
  let pity = 0, gap = 0, maxGap = 0;
  for (let i = 0; i < 20000; i++) {
    const d = drawRarities(10, pity, rng);
    for (const x of d.results) { gap++; if (tierOf(x.rarity) >= PITY_MIN_TIER) { maxGap = Math.max(maxGap, gap); gap = 0; } }
    pity = d.pity;
  }
  assert.ok(maxGap <= PITY_LIMIT, 'maxGap ' + maxGap);
});

test('単発：ダイヤ300消費・天井/履歴/召喚の証を更新', () => {
  const st = freshState({ diamond: 1000 });
  const r = pull(st, 'char', 1, seeded(1));
  assert.equal(r.ok, true);
  assert.equal(st.currencies.diamond, 1000 - COST_SINGLE);
  assert.equal(st.gacha.history.length, 1);
  assert.equal(st.currencies.summonPt, 1);
  assert.equal(st.stats.gachaPulls, 1);
  assert.equal(r.results.length, 1);
});

test('ダイヤ不足では引けず、1つも消費しない', () => {
  const st = freshState({ diamond: 299 });
  const r = pull(st, 'char', 1, seeded(1));
  assert.equal(r.ok, false);
  assert.equal(r.noDiamond, true);
  assert.equal(r.short, 1);
  assert.equal(st.currencies.diamond, 299);
  assert.equal(st.gacha.history.length, 0);
});

test('10連はステージ10クリアまでロック', () => {
  const st = freshState({ diamond: 10000, maxStage: 9 });
  const r = pull(st, 'char', 10, seeded(1));
  assert.equal(r.ok, false);
  assert.equal(r.locked10, true);
  assert.equal(st.currencies.diamond, 10000);
  st.progress.maxStage = 10;
  const r2 = pull(st, 'char', 10, seeded(1));
  assert.equal(r2.ok, true);
  assert.equal(r2.results.length, 10);
  assert.equal(st.currencies.diamond, 10000 - COST_TEN);
  assert.ok(r2.results.some((x) => tierOf(x.rarity) >= 2), '10連にSR以上が含まれる');
});

test('不正な回数は拒否', () => {
  const st = freshState({ diamond: 10000, maxStage: 20 });
  assert.equal(canPull(st, 'char', 5).ok, false);
  assert.equal(canPull(st, 'nope', 1).ok, false);
});

test('武器ガチャはステージ5、防具ガチャはステージ8で解放', () => {
  const st = freshState({ diamond: 10000, maxStage: 4 });
  assert.equal(pull(st, 'weapon', 1, seeded(2)).ok, false);
  st.progress.maxStage = 5;
  const r = pull(st, 'weapon', 1, seeded(2));
  assert.equal(r.ok, true);
  assert.equal(r.results[0].kind, 'equip');
  assert.equal(st.equipment.items.length, 1);
  assert.equal(pull(st, 'armor', 1, seeded(2)).ok, false);
  st.progress.maxStage = 8;
  assert.equal(pull(st, 'armor', 1, seeded(2)).ok, true);
});

test('未実装のガチャは表示のみで引けない', () => {
  const st = freshState({ diamond: 1e6, maxStage: 400 });
  const unimpl = BANNERS.filter((b) => !bannerStatus(st, b).implemented);
  assert.ok(unimpl.length > 0, '未実装バナーが区別されている');
  for (const b of unimpl) {
    const r = pull(st, b.id, 1, seeded(3));
    assert.equal(r.ok, false, b.id);
  }
  assert.equal(st.currencies.diamond, 1e6);
});

test('天井カウントはガチャ種類ごとに独立', () => {
  const st = freshState({ diamond: 1e6, maxStage: 20 });
  st.gacha.pity.char = 50;
  pull(st, 'weapon', 1, constRng(0));
  assert.equal(st.gacha.pity.char, 50);
  assert.equal(st.gacha.pity.weapon, 1);
});

test('重複キャラ：欠片 → 限界突破MAX後は覚醒石', () => {
  const st = freshState();
  const id = CHARACTERS.find((c) => c.rarity === 'SSR').id;
  assert.equal(grantCharacter(st, id).isNew, true);
  for (let i = 0; i < MAX_LB; i++) assert.equal(grantCharacter(st, id).dupe, 'shard');
  const before = st.currencies.awaken;
  const r = grantCharacter(st, id);
  assert.equal(r.dupe, 'awaken');
  assert.ok(st.currencies.awaken > before);
});

test('交換所：召喚の証でSR以上を確実に入手', () => {
  const st = freshState();
  const ur = CHARACTERS.find((c) => c.rarity === 'UR').id;
  assert.equal(exchangeCharacter(st, ur).ok, false);
  st.currencies.summonPt = 150;
  const r = exchangeCharacter(st, ur);
  assert.equal(r.ok, true);
  assert.equal(st.currencies.summonPt, 0);
  assert.ok(st.characters[ur]);
  const n = CHARACTERS.find((c) => c.rarity === 'N').id;
  st.currencies.summonPt = 9999;
  assert.equal(exchangeCharacter(st, n).ok, false, 'N は交換対象外');
});
