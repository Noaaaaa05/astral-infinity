import test from 'node:test';
import assert from 'node:assert/strict';
import { saveState, loadState, exportSave, importSave, clearSave, SAVE_KEY, BACKUP_KEY } from '../../js/core/storage.js';
import { createDefaultState, migrate } from '../../js/state/state.js';
import { pull } from '../../js/systems/gacha.js';
import { freshState, memStore, seeded } from './helpers.mjs';

test('保存 → 読み込みで同じ状態', () => {
  const s = memStore();
  const st = freshState({ diamond: 4321, maxStage: 7 });
  st.currencies.gold = [1.5, 40];
  assert.equal(saveState(st, s).ok, true);
  const r = loadState(migrate, s);
  assert.equal(r.source, 'main');
  assert.equal(r.state.currencies.diamond, 4321);
  assert.equal(r.state.progress.maxStage, 7);
  assert.deepEqual(r.state.currencies.gold, [1.5, 40]);
});

test('本体が破損していたらバックアップから復旧', () => {
  const s = memStore();
  const st = freshState({ diamond: 100 });
  saveState(st, s);
  st.currencies.diamond = 200;
  saveState(st, s); // この時点でバックアップ = diamond 100
  s.setItem(SAVE_KEY, s.getItem(SAVE_KEY).replace('"sum":"', '"sum":"x')); // チェックサム破損
  const r = loadState(migrate, s);
  assert.equal(r.source, 'backup');
  assert.equal(r.corrupted, true);
  assert.equal(r.state.currencies.diamond, 100);
});

test('中身の改ざんはチェックサムで検出', () => {
  const s = memStore();
  saveState(freshState({ diamond: 100 }), s);
  saveState(freshState({ diamond: 100 }), s);
  const raw = s.getItem(SAVE_KEY);
  s.setItem(SAVE_KEY, raw.replace('\\"diamond\\":100', '\\"diamond\\":999999'));
  assert.notEqual(s.getItem(SAVE_KEY), raw, '改ざんが適用された');
  const r = loadState(migrate, s);
  assert.equal(r.source, 'backup');
  assert.equal(r.state.currencies.diamond, 100);
});

test('両方壊れていたら新規扱い（例外を投げない）', () => {
  const s = memStore();
  s.setItem(SAVE_KEY, '{broken');
  s.setItem(BACKUP_KEY, 'garbage');
  const r = loadState(migrate, s);
  assert.equal(r.state, null);
  assert.equal(r.source, 'none');
  assert.equal(r.corrupted, true);
});

test('セーブなし', () => {
  const r = loadState(migrate, memStore());
  assert.equal(r.state, null);
  assert.equal(r.corrupted, false);
});

test('書き出し → 読み込み（日本語を含む）', () => {
  const st = freshState({ diamond: 777 });
  st.titles.equipped = '神域の覚醒者';
  const text = exportSave(st);
  assert.ok(text.startsWith('ASTRAL-INFINITY-SAVE:'));
  const r = importSave('  ' + text.slice(0, 40) + '\n' + text.slice(40) + '  ', migrate); // 改行・空白混入も許容
  assert.equal(r.ok, true);
  assert.equal(r.state.currencies.diamond, 777);
  assert.equal(r.state.titles.equipped, '神域の覚醒者');
});

test('不正な読み込みデータは拒否', () => {
  assert.equal(importSave('hello', migrate).ok, false);
  assert.equal(importSave('', migrate).ok, false);
  const text = exportSave(freshState());
  assert.equal(importSave(text.slice(0, -8), migrate).ok, false);
});

test('マイグレーション：欠けたキーを補完・不正値を修復', () => {
  const old = { version: 0, currencies: { diamond: -50, gold: [1, 3] }, characters: {}, selectedChar: 'nobody',
    equipment: { items: [], equipped: { weapon: 999 } }, battle: { active: { id: 'x' }, claimed: [] } };
  const st = migrate(old);
  const def = createDefaultState();
  for (const k of Object.keys(def)) assert.ok(k in st, 'key ' + k);
  assert.equal(st.currencies.diamond, 0);
  assert.deepEqual(st.currencies.gold, [1, 3], '既存値は保持');
  assert.ok(st.characters[st.selectedChar], '選択キャラが所持キャラに修復される');
  assert.equal(st.equipment.equipped.weapon, null, '存在しない装備参照を解除');
  assert.equal(st.battle.active, null, '中断戦闘は無効化');
  assert.ok(st.settings && st.settings.quality);
});

test('ガチャ結果は同期的に状態へ確定（保存してから演出）', () => {
  const s = memStore();
  const st = freshState({ diamond: 600 });
  pull(st, 'char', 1, seeded(5));
  saveState(st, s);
  // 演出中にリロードした想定：保存済みの状態にはダイヤ消費と結果の両方が含まれる
  const r = loadState(migrate, s).state;
  assert.equal(r.currencies.diamond, 300);
  assert.equal(r.gacha.history.length, 1);
  assert.equal(Object.keys(r.characters).length >= 1, true);
});

test('初期化', () => {
  const s = memStore();
  saveState(freshState(), s);
  clearSave(s);
  assert.equal(loadState(migrate, s).state, null);
});
