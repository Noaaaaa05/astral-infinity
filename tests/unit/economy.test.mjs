// 装備・キャラ強化・ショップ・ミッション・ログインボーナス
import test from 'node:test';
import assert from 'node:assert/strict';
import { createItem, enhance, enhanceCost, maxEnhance, dismantle, toggleLock, equip, autoEquip, bulkTargets, isEquipped, INVENTORY_CAP } from '../../js/systems/equipment.js';
import { EQUIP_BASES } from '../../js/data/equipment.js';
import { tierOf } from '../../js/data/rarity.js';
import { levelUp, limitBreak, lbStoneCost } from '../../js/systems/characters.js';
import { charLevelCap, charPower, MAX_LB } from '../../js/systems/stats.js';
import { buy, canBuy, refreshShop, hasFreeItem } from '../../js/systems/shop.js';
import { checkLogin, claimLogin, trackMission, missionList, claimMission, claimAll, refreshPeriods } from '../../js/systems/missions.js';
import { getGold } from '../../js/state/state.js';
import { BigNum } from '../../js/core/bignum.js';
import { CHARACTERS } from '../../js/data/characters.js';
import { freshState, seeded } from './helpers.mjs';

const baseOf = (slot, rar) => EQUIP_BASES.find((b) => b.slot === slot && b.rarity === rar);

test('装備UIDは同一ミリ秒・固定シードでも重複しない', () => {
  const ids = new Set();
  for (let i = 0; i < 500; i++) ids.add(createItem(baseOf('weapon', 'N').id, () => 0.5).uid);
  assert.equal(ids.size, 500);
});

test('装備強化：コストを消費してLv上昇・不足なら変化なし', () => {
  const st = freshState({ gold: [1, 9], stone: 0 });
  const it = createItem(baseOf('weapon', 'SR').id, seeded(1));
  st.equipment.items.push(it);
  const r0 = enhance(st, it.uid, 1, seeded(1));
  assert.equal(r0.ok, false, '強化石不足');
  assert.equal(it.lv, 0);
  st.currencies.stone = 10000;
  const cost = enhanceCost(it);
  const g0 = getGold(st);
  const r = enhance(st, it.uid, 1, seeded(1));
  assert.equal(r.ok, true);
  assert.equal(it.lv, 1);
  assert.ok(getGold(st).eq(g0.sub(cost.gold)));
  assert.equal(st.currencies.stone, 10000 - cost.stone);
});

test('装備強化：+5ごとにサブ能力が成長し、上限で止まる', () => {
  const st = freshState({ gold: [1, 30], stone: 1e7 });
  const it = createItem(baseOf('weapon', 'SR').id, seeded(2));
  st.equipment.items.push(it);
  const sum0 = it.subs.reduce((a, s) => a + s.val, 0);
  const r = enhance(st, it.uid, 999, seeded(2));
  assert.equal(it.lv, maxEnhance(it));
  assert.equal(r.grown.length, Math.floor(maxEnhance(it) / 5));
  assert.ok(it.subs.reduce((a, s) => a + s.val, 0) > sum0);
  assert.equal(enhance(st, it.uid, 1).ok, false);
});

test('分解：ロック・装備中は保護される', () => {
  const st = freshState();
  const a = createItem(baseOf('weapon', 'N').id, seeded(3));
  const b = createItem(baseOf('head', 'N').id, seeded(4));
  const c = createItem(baseOf('body', 'N').id, seeded(5));
  st.equipment.items.push(a, b, c);
  toggleLock(st, a.uid);
  equip(st, b.uid);
  assert.equal(isEquipped(st, b.uid), true);
  const r = dismantle(st, [a.uid, b.uid, c.uid]);
  assert.equal(r.count, 1);
  assert.deepEqual(st.equipment.items.map((i) => i.uid).sort(), [a.uid, b.uid].sort());
  assert.ok(r.gold > 0 && r.stone > 0);
  assert.deepEqual(bulkTargets(st, 8).length, 0);
});

test('UR以上の装備は入手時に自動ロック', () => {
  const ur = EQUIP_BASES.find((b) => tierOf(b.rarity) >= 4);
  assert.equal(createItem(ur.id, seeded(1)).locked, true);
});

test('最適装備で戦闘力が上がる', () => {
  const st = freshState();
  for (const slot of ['weapon', 'head', 'body', 'hands', 'feet', 'acc']) st.equipment.items.push(createItem(baseOf(slot, 'R').id, seeded(slot.length)));
  const p0 = charPower(st, st.selectedChar);
  assert.equal(autoEquip(st, st.selectedChar), true);
  const p1 = charPower(st, st.selectedChar);
  assert.ok(p1.gt(p0), `${p0} -> ${p1}`);
  assert.ok(Object.values(st.equipment.equipped).every((v) => v), '全部位に装備');
});

test('キャラ強化：ゴールド消費・上限・限界突破', () => {
  const st = freshState({ gold: [1, 40] });
  const id = st.selectedChar;
  const r = levelUp(st, id, 999);
  assert.equal(r.ok, true);
  assert.equal(st.characters[id].lv, charLevelCap(0));
  assert.equal(levelUp(st, id, 1).ok, false, '上限');
  assert.equal(limitBreak(st, id).ok, false, '欠片なし');
  st.currencies.awaken = lbStoneCost(id);
  assert.equal(limitBreak(st, id, true).ok, true);
  assert.equal(st.currencies.awaken, 0);
  assert.equal(levelUp(st, id, 1).ok, true, '上限が解放された');
  st.characters[id].lb = MAX_LB;
  assert.equal(limitBreak(st, id, true).ok, false);
});

test('キャラ強化：ゴールド不足では変化なし', () => {
  const st = freshState({ gold: [0, 0] });
  const id = st.selectedChar;
  assert.equal(levelUp(st, id, 1).ok, false);
  assert.equal(st.characters[id].lv, 1);
});

test('全キャラのデータが揃っている', () => {
  assert.ok(CHARACTERS.length >= 30);
  const ids = new Set(CHARACTERS.map((c) => c.id));
  assert.equal(ids.size, CHARACTERS.length, 'ID 重複なし');
  for (const r of ['N', 'R', 'SR', 'SSR', 'UR', 'LR', 'MR', 'GR', 'EX']) assert.ok(CHARACTERS.some((c) => c.rarity === r), r + ' のキャラがいる');
});

test('ショップ：無料ダイヤは1日1回・翌日リセット', () => {
  const st = freshState({ diamond: 0 });
  const d1 = new Date(2026, 0, 10, 12);
  refreshShop(st, d1);
  assert.equal(hasFreeItem(st), true);
  assert.equal(buy(st, 'free_dia').ok, true);
  assert.equal(st.currencies.diamond, 50);
  assert.equal(buy(st, 'free_dia').ok, false);
  assert.equal(st.currencies.diamond, 50);
  refreshShop(st, new Date(2026, 0, 11, 0, 1));
  assert.equal(canBuy(st, 'free_dia').ok, true);
});

test('ショップ：購入上限・通貨不足', () => {
  const st = freshState({ diamond: 1000 });
  for (let i = 0; i < 3; i++) assert.equal(buy(st, 'stone_dia').ok, true);
  assert.equal(buy(st, 'stone_dia').ok, false, '3回まで');
  assert.equal(st.currencies.diamond, 1000 - 450);
  assert.equal(st.currencies.stone, 240);
  st.currencies.diamond = 10;
  assert.equal(buy(st, 'gold_dia').ok, false);
  assert.equal(st.currencies.diamond, 10);
});

test('ログインボーナス：1日1回・二重受け取り不可・連続日数', () => {
  const st = freshState({ diamond: 0 });
  assert.equal(checkLogin(st, new Date(2026, 4, 1, 9)), true);
  assert.equal(checkLogin(st, new Date(2026, 4, 1, 22)), false, '同日2回目');
  const r = claimLogin(st);
  assert.ok(r && r.diamond > 0);
  assert.equal(claimLogin(st), null, '二重受け取り不可');
  checkLogin(st, new Date(2026, 4, 2, 9));
  assert.equal(st.login.streak, 2);
  checkLogin(st, new Date(2026, 4, 5, 9));
  assert.equal(st.login.streak, 1, '途切れたら1から');
});

test('デイリーミッション：達成→受け取り→二重不可・まとめて受け取り', () => {
  const st = freshState({ diamond: 0 });
  refreshPeriods(st, new Date());
  trackMission(st, 'gacha', 1);
  trackMission(st, 'kills', 500);
  const done = missionList(st, 'daily').filter((m) => m.done).map((m) => m.def.id);
  assert.ok(done.includes('d_gacha') && done.includes('d_kills'));
  assert.ok(claimMission(st, 'daily', 'd_gacha'));
  assert.equal(claimMission(st, 'daily', 'd_gacha'), null);
  assert.equal(claimMission(st, 'daily', 'd_clears'), null, '未達成は受け取れない');
  const before = st.currencies.diamond;
  claimAll(st);
  assert.ok(st.currencies.diamond > before);
  assert.equal(claimMission(st, 'daily', 'd_kills'), null);
});

test('インベントリ上限の定義', () => {
  assert.equal(INVENTORY_CAP, 400);
  assert.ok(BigNum.from(freshState().currencies.gold).gt(0));
});
