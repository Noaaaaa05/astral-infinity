// ヘッドレス戦闘エンジン：操作・当たり判定・成長・クリア・ボス・長時間・巨大数
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../../js/battle/engine.js';
import { STAGE_BY_ID, STAGES } from '../../js/data/stages.js';
import { CHAR_BY_ID, CHARACTERS } from '../../js/data/characters.js';
import { computeStats } from '../../js/systems/stats.js';
import { BigNum } from '../../js/core/bignum.js';
import { runBattle } from '../sim/bot.mjs';
import { freshState } from './helpers.mjs';

function mk(stageId = 1, over = {}) {
  const st = freshState();
  if (over.lv) st.characters[st.selectedChar].lv = over.lv;
  const stats = computeStats(st, st.selectedChar);
  if (over.atkMul) stats.atk = BigNum.from(stats.atk).mul(over.atkMul);
  if (over.hpMul) stats.hp = BigNum.from(stats.hp).mul(over.hpMul);
  return new Battle({ stage: STAGE_BY_ID[String(stageId)], stats, charDef: CHAR_BY_ID[st.selectedChar], seed: over.seed || 777, headless: true });
}
const run = (b, sec, dt = 1 / 60) => { for (let i = 0; i < sec / dt; i++) { if (b.awaitingChoice) b.choose(0); if (b.chestOpen) b.closeChest(); b.update(dt); b.drainEvents(); } };

test('移動：入力方向へ移動速度ぶん進む', () => {
  const b = mk();
  const x0 = b.player.x, y0 = b.player.y;
  b.setInput(1, 0);
  for (let i = 0; i < 60; i++) b.update(1 / 60);
  const dx = b.player.x - x0;
  assert.ok(Math.abs(dx - b.st.move) / b.st.move < 0.05, `dx=${dx} move=${b.st.move}`);
  assert.ok(Math.abs(b.player.y - y0) < 1e-6);
  assert.equal(b.player.face, 1);
});

test('斜め入力は正規化される', () => {
  const b = mk();
  b.setInput(5, 5);
  const x0 = b.player.x, y0 = b.player.y;
  for (let i = 0; i < 60; i++) b.update(1 / 60);
  const d = Math.hypot(b.player.x - x0, b.player.y - y0);
  assert.ok(Math.abs(d - b.st.move) / b.st.move < 0.05);
});

test('回避：高速移動・無敵時間・チャージ消費とクールダウン', () => {
  const b = mk();
  b.setInput(0, 1);
  const y0 = b.player.y;
  assert.equal(b.requestDash(), true);
  assert.ok(b.player.iframes >= 0.38);
  assert.equal(b.requestDash(), false, 'チャージ切れ');
  for (let i = 0; i < 12; i++) b.update(1 / 60);
  assert.ok(b.player.y - y0 > 120, 'dash distance ' + (b.player.y - y0));
  run(b, b.st.dashCd + 0.2);
  assert.equal(b.player.dashCharges, b.st.dashCharges, 'クールダウン後に回復');
});

test('必殺技：ゲージ100で発動しゲージが0に', () => {
  const b = mk();
  assert.equal(b.requestUlt(), false);
  b.player.ult = 100;
  assert.equal(b.requestUlt(), true);
  assert.equal(b.player.ult, 0);
  assert.equal(b.ults, 1);
  const ev = b.drainEvents();
  assert.ok(ev.some((e) => e.type === 'ult'));
});

test('当たり判定：接触した敵からダメージ・無敵中は無効', () => {
  const b = mk();
  run(b, 0.1);
  b.player.iframes = 5;
  const e = b.spawnEnemy('slime', b.player.x, b.player.y, { force: true });
  assert.ok(e);
  const hp0 = b.player.hp;
  run(b, 0.3);
  assert.equal(b.player.hp, hp0, '無敵中はノーダメージ');
  b.player.iframes = 0;
  b.weapons.length = 0; // 敵を倒さないよう武器を外す
  const e2 = b.spawnEnemy('slime', b.player.x, b.player.y, { force: true });
  run(b, 0.5);
  assert.ok(b.player.hp < hp0, 'ダメージを受ける');
});

test('攻撃：自動攻撃で敵を倒し経験値を落とす', () => {
  const b = mk();
  b.player.iframes = 99;
  for (let i = 0; i < 6; i++) b.spawnEnemy('slime', b.player.x + 60 + i * 5, b.player.y, { force: true });
  run(b, 4);
  assert.ok(b.kills >= 1, 'kills ' + b.kills);
});

test('レベルアップ：3択が提示され選択で成長', () => {
  const b = mk();
  b.gainXp(1000);
  b.update(1 / 60);
  assert.equal(b.awaitingChoice, true);
  assert.equal(b.choices.length, 3);
  const lv0 = b.level, wCount = b.weapons.length, pCount = Object.keys(b.passives).length;
  const wLv = b.weapons.map((w) => w.lv).join();
  b.choose(0);
  assert.ok(b.level > lv0 || b.pendingLevels >= 0);
  const changed = b.weapons.length !== wCount || Object.keys(b.passives).length !== pCount || b.weapons.map((w) => w.lv).join() !== wLv;
  assert.ok(changed, '選択が反映される');
});

test('ステージ1を通常プレイでクリアできる（ボット）', () => {
  const st = freshState();
  const { r } = runBattle(st, 1, { seed: 11, maxTime: 400 });
  assert.equal(r.cleared, true);
  assert.ok(r.finalLevel >= 5, 'level ' + r.finalLevel);
  assert.ok(r.kills > 100);
});

test('ボスステージ：育成済みキャラでボスを撃破してクリア', () => {
  const st = freshState({ maxStage: 4 });
  st.characters[st.selectedChar].lv = 30;
  const { r } = runBattle(st, 5, { seed: 5, maxTime: 600 });
  assert.equal(r.bossKilled, 'kingSlime');
  assert.equal(r.cleared, true);
});

test('撤退：結果が確定し二度目の撤退は無視', () => {
  const b = mk();
  run(b, 1);
  b.retreat();
  assert.equal(b.over, true);
  assert.equal(b.result.retreated, true);
  const id = b.result.battleId;
  b.retreat();
  assert.equal(b.result.battleId, id);
});

test('同じシード・同じ入力なら結果が一致（再現性）', () => {
  const a = mk(2, { seed: 99 }), c = mk(2, { seed: 99 });
  for (const b of [a, c]) { b.player.iframes = 999; for (let i = 0; i < 1800; i++) { b.setInput(Math.cos(i / 90), Math.sin(i / 90)); if (b.awaitingChoice) b.choose(0); if (b.chestOpen) b.closeChest(); b.update(1 / 60); b.drainEvents(); } }
  assert.equal(a.kills, c.kills);
  assert.equal(a.level, c.level);
  assert.equal(Math.round(a.player.x), Math.round(c.player.x));
});

test('長時間プレイ：エンティティ数が上限内・NaN なし・速度維持', () => {
  const b = mk(20, { seed: 3 });
  let maxE = 0, maxP = 0, maxT = 0, maxProj = 0;
  const t0 = process.hrtime.bigint();
  const steps = 60 * 600; // 10 分
  for (let i = 0; i < steps; i++) {
    b.player.iframes = 1; b.player.hp = b.player.maxHp;
    b.setInput(Math.cos(i / 200), Math.sin(i / 300));
    if (b.awaitingChoice) b.choose(i % 3);
    if (b.chestOpen) b.closeChest();
    b.update(1 / 60);
    b.drainEvents();
    if (b.over) break;
    maxE = Math.max(maxE, b.enemies.length); maxP = Math.max(maxP, b.parts.length); maxT = Math.max(maxT, b.texts.length); maxProj = Math.max(maxProj, b.projs.length);
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  assert.ok(Number.isFinite(b.player.x) && Number.isFinite(b.player.y), 'position finite');
  assert.ok(maxE <= b.maxEnemies + 110, 'enemies ' + maxE);
  assert.ok(maxP <= 600, 'particles ' + maxP);
  assert.ok(maxT <= 100, 'texts ' + maxT);
  assert.ok(maxProj < 2000, 'projs ' + maxProj);
  const perStep = ms / steps;
  assert.ok(perStep < 4, `avg step ${perStep.toFixed(3)}ms`);
});

test('巨大数ステータスでもダメージ・HPが有限（スケーリング）', () => {
  const b = mk(20, { atkMul: BigNum.from(10).pow(250), hpMul: BigNum.from(10).pow(250) });
  b.player.iframes = 99;
  for (let i = 0; i < 10; i++) b.spawnEnemy('slime', b.player.x + 50, b.player.y + i * 4, { force: true });
  run(b, 3);
  assert.ok(Number.isFinite(b.atkF) && b.atkF > 0);
  assert.ok(Number.isFinite(b.player.hp) && b.player.hp > 0);
  assert.ok(b.Sd > 200, 'damage scale ' + b.Sd);
  assert.ok(b.kills >= 1);
  const mh = BigNum.from(b.summary(false).maxHit);
  assert.ok(mh.e > 200, 'max hit ' + mh.toString());
});

test('全ステージ・全キャラで戦闘を開始できる', () => {
  const st = freshState();
  for (const c of CHARACTERS) st.characters[c.id] = { lv: 1, lb: 0 };
  for (const s of STAGES) {
    for (const c of CHARACTERS.filter((_, i) => i % 5 === s.num % 5)) {
      const b = new Battle({ stage: s, stats: computeStats(st, c.id), charDef: c, seed: s.num, headless: true });
      b.player.iframes = 99; b.player.ult = 100;
      b.requestUlt();
      run(b, 2, 1 / 30);
      assert.ok(Number.isFinite(b.player.x), `${s.id}/${c.id}`);
    }
  }
});
