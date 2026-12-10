// 提供素材（assets/manifest.json）とゲームデータの ID 対応を確かめる
//   ・全キャラ・全モンスター・全武器・全装備・全ワールドに素材が割り当たっている
//   ・マニフェストが指すファイルが実在する
//   ・コードが名前で参照するエフェクト・地形の素材が存在する
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHARACTERS } from '../../js/data/characters.js';
import { ENEMIES, BOSSES } from '../../js/data/enemies.js';
import { EQUIP_BASES } from '../../js/data/equipment.js';
import { WORLDS } from '../../js/data/stages.js';
import { WORLD_ART, THEME_ART, fieldPropNames, fieldArtOf } from '../../js/data/worldArt.js';
import { FX_BY, FX_DIR, WEAPON_TYPE_FX } from '../../js/render/fxArt.js';
import { BOSS_UNASSIGNED } from '../../tools/asset-mapping.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8'));
const E = man.entries;
const has = (cat, id) => !!E[cat + '/' + id];

test('マニフェストの形式と、指しているファイルが実在すること', () => {
  assert.equal(man.version, 2);
  const keys = Object.keys(E);
  assert.ok(keys.length >= 600, '登録数 ' + keys.length);
  for (const k of keys) {
    const e = E[k];
    assert.ok(e.f && e.w > 0 && e.h > 0, k + ' の項目が不完全');
    assert.ok(fs.existsSync(path.join(ROOT, 'assets', e.f)), k + ' → ' + e.f + ' が無い');
    assert.ok(/\.(webp|png)$/.test(e.f), k + ' は WebP/PNG であること');
  }
});

test('全 31 キャラに戦闘ドット絵と立ち絵がある（ゲーム ID のまま）', () => {
  assert.equal(CHARACTERS.length, 31);
  for (const c of CHARACTERS) {
    assert.ok(has('bchar', c.id), 'bchar/' + c.id);
    assert.ok(has('portrait', c.id), 'portrait/' + c.id);
  }
});

test('全モンスターに戦闘ドット絵と図鑑イラストがある', () => {
  for (const id of Object.keys(ENEMIES)) {
    assert.ok(has('bmon', id), 'bmon/' + id);
    assert.ok(has('imon', id), 'imon/' + id);
  }
});

test('ボスは素材があるか、割り当てない理由が記録されている', () => {
  for (const id of Object.keys(BOSSES)) {
    if (has('bboss', id)) assert.ok(has('iboss', id), 'iboss/' + id);
    else assert.ok(BOSS_UNASSIGNED[id], id + ' は素材も未割り当ての理由も無い');
  }
});

test('全武器にドット絵とイラスト、全防具・装飾品にイラストがある', () => {
  assert.ok(EQUIP_BASES.length >= 126);
  for (const b of EQUIP_BASES) {
    assert.ok(has('iequip', b.id), 'iequip/' + b.id);
    if (b.slot === 'weapon') assert.ok(has('bweapon', b.id), 'bweapon/' + b.id);
  }
});

test('全 20 ワールドに選択背景と戦闘用の地面があり、地面は戦闘専用（選択背景と別画像）', () => {
  assert.ok(WORLDS.length >= 20);
  // ワールド 21 以降（未実装）は 20 の素材を使う
  for (const w of WORLDS) assert.ok(has('ground', fieldArtOf({ world: w.id, theme: w.theme }).world), 'ground for world ' + w.id);
  for (let w = 1; w <= 20; w++) {
    assert.ok(has('worldsel', w), 'worldsel/' + w);
    assert.ok(has('ground', w), 'ground/' + w);
    assert.notEqual(E['worldsel/' + w].f, E['ground/' + w].f);
    assert.ok(WORLD_ART[w], 'WORLD_ART[' + w + ']');
  }
});

test('ワールド・テーマが置く地形はすべて素材がある', () => {
  for (const art of [...Object.values(WORLD_ART), ...Object.values(THEME_ART)]) {
    const full = Object.assign({ tall: [], flat: [] }, art);
    for (const n of fieldPropNames(full)) assert.ok(has('prop', n), 'prop/' + n);
  }
});

test('コードが名前で使うエフェクト素材がすべて存在する', () => {
  const names = new Set();
  for (const use of Object.values(FX_BY)) for (const n of Object.values(use)) names.add(n);
  for (const n of Object.keys(FX_DIR)) names.add(n);
  for (const n of Object.values(WEAPON_TYPE_FX)) names.add(n);
  const src = ['js/render/renderer.js', 'js/ui/gachaFx.js', 'js/ui/screens/battle.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const pats = [
    /(?:addFxImg|drawFxImage|drawFxBox|fxSprite)\((?:g, )?'([a-z_]+)'/g,
    /\['([a-z_]+)', [\d.]+, [\d.]+, -?[\d.]+\]/g, // ガチャの BURST_FX
    /fxImg\('([a-z_]+)'\)/g,
  ];
  const fxNames = new Set(Object.keys(E).filter((k) => k.startsWith('fx/')).map((k) => k.slice(3)));
  for (const re of pats) for (const m of src.matchAll(re)) names.add(m[1]);
  for (const n of names) assert.ok(fxNames.has(n) || has('prop', n), 'fx/' + n + ' が無い');
  assert.ok(names.size >= 40, '参照数 ' + names.size);
});

test('将来用の素材差し込み口（正式アニメ等）が無くても既存素材だけで動く', () => {
  // 正式アニメ（banim）・カットインは未提供。無い状態で登録が 0 でも他は揃っている
  const n = (cat) => Object.keys(E).filter((k) => k.startsWith(cat + '/')).length;
  assert.equal(n('bchar'), 31);
  assert.equal(n('fx'), 100);
  assert.equal(n('prop'), 80);
});
