// 解放条件・戦闘報酬・二重受け取り防止
import test from 'node:test';
import assert from 'node:assert/strict';
import { FEATURES, isUnlocked, isImplemented, newlyReached, IMPLEMENTED_PHASE } from '../../js/data/unlocks.js';
import { applyBattleResult, REWARD, repeatDiamonds } from '../../js/systems/rewards.js';
import { STAGES } from '../../js/data/stages.js';
import { freshState, seeded } from './helpers.mjs';

const SPEC_UNLOCK = { gachaChar: 0, equipment: 3, eliteHunt: 3, gachaWeapon: 5, giantHunt: 5, gacha10: 10, evolution: 15, fusion: 15, skillBoard: 20, gachaRelic: 25,
  forge: 30, dungeon: 40, awaken: 50, bossRush: 60, expedition: 75, rebirth: 100, deify: 150, transcend: 200, genesis: 300, infinite: 400 };

test('解放ステージが仕様どおり', () => {
  for (const id in SPEC_UNLOCK) {
    const f = FEATURES.find((x) => x.id === id);
    assert.ok(f, id);
    assert.equal(f.stage, SPEC_UNLOCK[id], id);
  }
});

test('条件到達の前後で解放状態が切り替わる', () => {
  const st = freshState({ maxStage: 2 });
  assert.equal(isUnlocked(st, 'gachaChar'), true);
  assert.equal(isUnlocked(st, 'equipment'), false);
  st.progress.maxStage = 3;
  assert.equal(isUnlocked(st, 'equipment'), true);
  assert.equal(isUnlocked(st, 'gacha10'), false);
  st.progress.maxStage = 10;
  assert.equal(isUnlocked(st, 'gacha10'), true);
});

test('未実装機能は条件を満たしても解放扱いにならない', () => {
  const st = freshState({ maxStage: 9999 });
  for (const f of FEATURES) {
    assert.equal(isUnlocked(st, f.id), f.phase <= IMPLEMENTED_PHASE, f.id);
    assert.equal(isImplemented(f.id), f.phase <= IMPLEMENTED_PHASE, f.id);
  }
});

test('newlyReached はその区間で到達した機能だけ返す', () => {
  const ids = newlyReached(4, 10).map((f) => f.id);
  assert.ok(ids.includes('gachaWeapon'));
  assert.ok(ids.includes('gacha10'));
  assert.ok(!ids.includes('equipment'));
});

function summary(over) {
  return Object.assign({ battleId: 'b' + Math.random(), stageId: 1, cleared: true, time: 150, kills: 300, eliteKills: 2, level: 12,
    goldCollected: 100, diamondsCollected: 0, enemyKills: { slime: 300 } }, over);
}

test('初回クリア：ダイヤ150・最大ステージ更新・解放通知', () => {
  const st = freshState({ diamond: 0, maxStage: 2 });
  const r = applyBattleResult(st, summary({ stageId: 3 }), seeded(1));
  assert.equal(r.firstClear, true);
  assert.equal(st.currencies.diamond, REWARD.firstClear);
  assert.equal(st.progress.maxStage, 3);
  assert.ok(st.pendingUnlocks.includes('equipment'));
  assert.ok(st.equipment.items.length >= 3, '装備ドロップ＋初回プレゼント');
});

test('2回目以降のクリアは少量のダイヤ', () => {
  const st = freshState({ diamond: 0 });
  applyBattleResult(st, summary({ stageId: 1 }), seeded(1));
  const d1 = st.currencies.diamond;
  const r = applyBattleResult(st, summary({ stageId: 1 }), seeded(1));
  assert.equal(r.firstClear, false);
  assert.equal(st.currencies.diamond - d1, repeatDiamonds(1));
});

test('同じ battleId の結果は二重に受け取れない', () => {
  const st = freshState({ diamond: 0 });
  const s = summary({ battleId: 'same-id' });
  assert.equal(applyBattleResult(st, s, seeded(1)).firstClear, true);
  const dia = st.currencies.diamond, gold = JSON.stringify(st.currencies.gold);
  const r = applyBattleResult(st, s, seeded(1));
  assert.equal(r.duplicate, true);
  assert.equal(st.currencies.diamond, dia);
  assert.equal(JSON.stringify(st.currencies.gold), gold);
});

test('敗北時はクリア扱いにならないが少量の報酬は得る', () => {
  const st = freshState({ diamond: 0 });
  const r = applyBattleResult(st, summary({ cleared: false, kills: 50 }), seeded(1));
  assert.equal(r.cleared, false);
  assert.equal(st.progress.maxStage, 0);
  assert.equal(st.currencies.diamond, 0);
  assert.ok(st.currencies.gold[0] > 0);
});

test('ボス初討伐ボーナスは1回だけ', () => {
  const st = freshState({ diamond: 0, maxStage: 4 });
  applyBattleResult(st, summary({ stageId: 5, bossKilled: 'kingSlime' }), seeded(1));
  assert.equal(st.currencies.diamond, REWARD.firstClear + REWARD.bossFirstKill);
  const before = st.currencies.diamond;
  applyBattleResult(st, summary({ stageId: 5, bossKilled: 'kingSlime' }), seeded(1));
  assert.equal(st.currencies.diamond - before, repeatDiamonds(5));
});

test('ステージ1〜20がすべて定義されている', () => {
  assert.equal(STAGES.length, 20);
  STAGES.forEach((s, i) => { assert.equal(s.num, i + 1); assert.ok(s.objective && s.objective.type); });
  assert.ok(STAGES.filter((s) => s.objective.type === 'boss').length >= 4, 'ボスステージが複数');
});
