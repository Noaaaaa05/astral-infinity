// 完成済みキャラ（リオ・ミナ以外の 21 体）の戦闘モーションと、修正版待ちのキャラ（8 体）の扱い
//   ・js/data/charMotions.js：21 体が ready、8 体が pending。図鑑のキャラ全員が載っている
//   ・マニフェスト：ready のキャラは 12 動作のシートがあり、コマ数は素材の motion_index と同じ。素材の向き（face）も登録どおり
//   ・pending のキャラはシートを読み込まない（マニフェストに無い）。出撃できず、リオで出撃する。セーブ・所持は変えない
//   ・再生設定：初期武器の種類で melee / ranged / support。リオ・ミナは専用のまま
//   ・汎用の再生設定でも全コマが順番に出て、攻撃のコマが発射・斬撃・発動の瞬間に出る（60fps・30fps）
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHAR_MOTIONS, MOTION_ACTS, PENDING_MOTION_IDS, isDeployable, motionPending, motionFacing } from '../../js/data/charMotions.js';
import { CHARACTERS, CHAR_BY_ID, STARTER_CHAR } from '../../js/data/characters.js';
import { HeroAnimator, motionProfileFor } from '../../js/render/heroAnimator.js';
import { ANIM_FALLBACK } from '../../js/render/assets.js';
import { selectChar, deployChar } from '../../js/systems/characters.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const E = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8')).entries;
const SRC = path.join(ROOT, 'assets/_source/motion/pack_29');
const INDEX = [...JSON.parse(fs.readFileSync(path.join(SRC, 'motion_index_A.json'), 'utf8')), ...JSON.parse(fs.readFileSync(path.join(SRC, 'motion_index_B.json'), 'utf8'))];

const PENDING = ['n_garo', 'r_zeke', 'sr_rin', 'ssr_glacies', 'lr_seraphina', 'lr_abyss', 'mr_zenova', 'ex_voidzero'];
const DONE = ['n_kuro', 'n_tetra', 'n_pomu', 'r_seira', 'r_dante', 'r_yuki', 'r_fei', 'r_bolg', 'sr_aria', 'sr_gale', 'sr_nox', 'sr_mel', 'sr_kaito',
  'ssr_lucia', 'ssr_vald', 'ssr_sylph', 'ssr_ignis', 'ur_chronoa', 'ur_raizel', 'ur_noir', 'gr_arcadia'];

const sheetsOf = (id) => {
  const out = {};
  for (const [k, e] of Object.entries(E)) if (k.startsWith('banim/' + id + '_') && MOTION_ACTS.includes(k.slice(('banim/' + id + '_').length))) out[k.slice(('banim/' + id + '_').length)] = e;
  return out;
};

test('一覧：完成済み 21 体＋リオ・ミナが ready、修正版待ちの 8 体が pending。図鑑のキャラ全員が載っている', () => {
  assert.deepEqual([...PENDING_MOTION_IDS].sort(), [...PENDING].sort());
  for (const id of [...DONE, 'n_lio', 'n_mina']) { assert.equal(CHAR_MOTIONS[id].status, 'ready', id); assert.ok(isDeployable(id), id); assert.ok(!motionPending(id), id); }
  for (const id of PENDING) { assert.equal(CHAR_MOTIONS[id].status, 'pending', id); assert.ok(!isDeployable(id), id); assert.ok(motionPending(id), id); }
  for (const c of CHARACTERS) assert.ok(CHAR_MOTIONS[c.id], c.id + ' が一覧に無い');
  assert.equal(Object.keys(CHAR_MOTIONS).length, CHARACTERS.length);
  assert.deepEqual(MOTION_ACTS, ['idle', 'walk', 'run', 'attack', 'combo', 'cast', 'dodge', 'dash', 'ult', 'hurt', 'death', 'victory']);
  // 一覧に無いキャラ ID は出撃できる扱い（今後キャラが増えても止まらない）
  assert.ok(isDeployable('x_unknown'));
});

test('マニフェスト：完成済み 21 体は 12 動作のシートがあり、コマ数・大きさ・足元は素材の motion_index と同じ', () => {
  for (const id of DONE) {
    const S = sheetsOf(id);
    assert.deepEqual(Object.keys(S).sort(), [...MOTION_ACTS].sort(), id);
    const src = INDEX.find((c) => c.character_id === id);
    assert.ok(src, id + ' が motion_index に無い');
    for (const act of MOTION_ACTS) {
      const e = S[act], s = src.actions[act];
      assert.equal(e.frames, s.frame_count, id + '_' + act);
      assert.equal(e.fw, 128); assert.equal(e.fh, 128); assert.equal(e.w, e.frames * 128); assert.equal(e.h, 128);
      assert.equal(e.ax, s.anchor_px[0]); assert.equal(e.ay, s.anchor_px[1]);
      assert.equal(e.ms, s.preview_frame_ms, id + '_' + act);
      assert.equal(e.f, 'battle/animations/' + id + '_' + act + '.webp');
      assert.ok(fs.existsSync(path.join(ROOT, 'assets', e.f)), e.f);
      // 素材の向き：左向きに描かれたシートだけ face = -1（描画で反転して進む向きに合わせる）
      assert.equal(e.face === -1 ? 'left' : 'right', motionFacing(id, act), id + '_' + act);
    }
  }
  // README のとおり、コマ数は 76 に固定ではない（クロの連続攻撃は 9 コマ）
  assert.equal(sheetsOf('n_kuro').combo.frames, 9);
});

test('向き：同じキャラでも動作ごとに素材の向きが違うものを登録どおり反映（テトラ・セイラ・ダンテ・カイト・ルシア・シルフィ）', () => {
  const face = (id, act) => (E['banim/' + id + '_' + act].face === -1 ? 'L' : 'R');
  assert.equal(face('n_tetra', 'run'), 'L'); assert.equal(face('n_tetra', 'attack'), 'R'); assert.equal(face('n_tetra', 'ult'), 'R');
  assert.equal(face('r_seira', 'idle'), 'L'); assert.equal(face('r_seira', 'dash'), 'R');
  assert.equal(face('r_dante', 'run'), 'R'); assert.equal(face('r_dante', 'death'), 'L');
  assert.equal(face('sr_kaito', 'run'), 'R'); assert.equal(face('sr_kaito', 'dodge'), 'L');
  assert.equal(face('ssr_lucia', 'run'), 'L'); assert.equal(face('ssr_lucia', 'combo'), 'R');
  assert.equal(face('ssr_sylph', 'run'), 'L'); assert.equal(face('ssr_sylph', 'attack'), 'R');
});

test('修正版待ちの 8 体：戦闘用シートは読み込まない（マニフェストに無い）。素材の元データも置いていない', () => {
  for (const id of PENDING) {
    assert.deepEqual(Object.keys(sheetsOf(id)), [], id);
    for (const act of MOTION_ACTS) assert.ok(!fs.existsSync(path.join(ROOT, 'assets/battle/animations', id + '_' + act + '.webp')), id + '_' + act);
  }
  // 図鑑・ガチャ用の立ち絵などは今までどおり（戦闘用シート以外は消していない）
  for (const id of PENDING) assert.ok(Object.keys(E).some((k) => !k.startsWith('banim/') && k.includes(id)), id + ' の立ち絵などが無い');
});

test('再生設定：リオ＝sword・ミナ＝mage のまま。ほかは初期武器の種類で melee / ranged / support', () => {
  assert.equal(motionProfileFor(CHAR_BY_ID.n_lio), 'sword');
  assert.equal(motionProfileFor(CHAR_BY_ID.n_mina), 'mage');
  const want = {
    melee: ['r_dante', 'r_bolg', 'sr_gale', 'sr_nox', 'ssr_vald'],
    ranged: ['n_kuro', 'n_tetra', 'r_yuki', 'r_fei', 'sr_aria', 'ssr_sylph', 'ssr_ignis', 'ur_chronoa', 'ur_raizel', 'ur_noir'],
    support: ['n_pomu', 'r_seira', 'sr_mel', 'sr_kaito', 'ssr_lucia', 'gr_arcadia'],
  };
  for (const [prof, ids] of Object.entries(want)) for (const id of ids) assert.equal(motionProfileFor(CHAR_BY_ID[id]), prof, id);
  assert.equal(Object.values(want).flat().length, DONE.length);
});

/** テスト用のセーブ（状態の一部） */
const fakeState = (owned, sel) => ({ selectedChar: sel, characters: Object.fromEntries(owned.map((id) => [id, { lv: 1, lb: 0, shards: 0, isNew: true }])) });

test('出撃：修正版待ちのキャラは選べず、選ばれていた（以前のセーブ）ならリオで出撃。セーブの選択・所持は書き換えない', () => {
  const s = fakeState(['n_lio', 'n_garo', 'n_kuro'], 'n_lio');
  assert.equal(selectChar(s, 'n_garo'), false);
  assert.equal(s.selectedChar, 'n_lio');
  assert.equal(selectChar(s, 'n_kuro'), true);
  assert.equal(s.selectedChar, 'n_kuro');
  assert.equal(deployChar(s), 'n_kuro');
  // 以前のセーブでガロが選ばれていた
  const old = fakeState(['n_lio', 'n_garo'], 'n_garo');
  assert.equal(deployChar(old), STARTER_CHAR);
  assert.equal(old.selectedChar, 'n_garo'); // 書き換えない（修正版が入れば、そのままガロで出撃できる）
  assert.ok(old.characters.n_garo);
  // リオがいない（ありえないが）ときは、出撃できる所持キャラの先頭
  const odd = fakeState(['ex_voidzero', 'r_fei'], 'ex_voidzero');
  assert.equal(deployChar(odd), 'r_fei');
  // 持っていないキャラ・出撃できるキャラはそのまま
  assert.equal(deployChar(fakeState(['n_lio', 'ur_noir'], 'ur_noir')), 'ur_noir');
});

// ---- 汎用の再生設定（エンジンを模した状態で） ----
function resolverFor(id) {
  const S = sheetsOf(id);
  return (a) => { for (const x of ANIM_FALLBACK[a] || [a]) if (S[x]) return { name: x, n: S[x].frames, ms: S[x].ms }; return null; };
}
function fakeBattle(beh, cd = 1.0) {
  const w = { beh, lv: 1, p: { cd, amount: 1 }, cdT: 0.6, tickT: 0.5, evolved: false };
  return {
    t: 0, phase: 'play', over: false, input: { x: 0, y: 0 }, st: { move: 150, cdMul: 1, amount: 0 }, weapons: [w], enemies: [{ x: -80, y: 0 }], allies: [],
    player: { x: 0, y: 0, face: 1, dirX: 1, dirY: 0, moving: false, hurtT: 0, dashT: 0, dashDirX: 0, dead: false, deadT: 0, buffs: {} },
    nearestEnemy() { return this.enemies[0] || null; },
  };
}
/** dt 秒ずつ進める。step(b, dt) が true を返した更新（撃った・発動した）で表示していたコマを fires に残す */
function play(A, b, secs, dt, resolve, step) {
  const seq = [], fires = [];
  for (let t = 0; t < secs; t += dt) {
    b.t += dt;
    const f = step ? step(b, dt) : false;
    const o = A.update(b, dt, resolve);
    seq.push(o.sheet + ':' + o.frame);
    if (f) fires.push(o.sheet + ':' + o.frame);
  }
  return { seq, fires };
}
const framesOf = (seq, sheet) => seq.filter((s) => s.startsWith(sheet + ':')).map((s) => +s.split(':')[1]);
const dedupe = (a) => a.filter((v, i) => i === 0 || v !== a[i - 1]);
const range = (n) => [...Array(n).keys()];
/** 主武器のクールダウンを進める（エンジンの updateWeapon と同じ。撃ったら true） */
const fireStep = (b, d) => { const w = b.weapons[0]; w.cdT -= d; if (w.cdT <= 0) { w.cdT += Math.max(0.05, w.p.cd); return true; } return false; };
/** 聖域：発動の間隔 tickT（0.5 秒）が戻ったら発動 */
const auraStep = (b, d) => { const w = b.weapons[0]; w.tickT -= d; if (w.tickT <= 0) { w.tickT = 0.5; return true; } return false; };

for (const fps of [60, 30]) {
  const dt = 1 / fps;
  for (const id of DONE) {
    const def = CHAR_BY_ID[id], prof = motionProfileFor(def), resolve = resolverFor(id), S = sheetsOf(id);
    test(`${def.name}（${id}・${prof}）：攻撃・連続攻撃・回避・ダッシュ・被弾・詠唱・必殺技・死亡・勝利の全コマ（${fps}fps）`, () => {
      // 通常攻撃（立ち止まって）
      const A = new HeroAnimator(); A.setProfile(prof);
      const b = fakeBattle(def.weapon);
      let r;
      if (def.weapon === 'aura') r = play(A, b, 3.2, dt, resolve, auraStep);
      else if (def.weapon === 'familiar') {
        // 精霊が攻撃したとき（攻撃の間隔 atkT が戻る）に「指示する」動作
        b.allies.push({ weapon: b.weapons[0], atkT: 0.3 });
        r = play(A, b, 3.2, dt, resolve, (bb, d) => { const x = bb.allies[0]; x.atkT -= d; if (x.atkT <= 0) { x.atkT = 0.6; return true; } return false; });
      } else r = play(A, b, 3.2, dt, resolve, fireStep);
      assert.deepEqual(dedupe(framesOf(r.seq, 'attack')).slice(0, S.attack.frames), range(S.attack.frames), id + ' attack ' + dedupe(framesOf(r.seq, 'attack')));
      if (def.weapon !== 'familiar') {
        // 攻撃のコマ（コマ数が 6 なら 4 コマ目、違えば中央）が、撃った・斬った・発動した更新に出ている
        const hit = S.attack.frames === 6 ? 3 : Math.floor(S.attack.frames / 2);
        const onAtk = r.fires.filter((s) => s.startsWith('attack:'));
        assert.ok(onAtk.length >= 1, id + ' 攻撃中の発射が無い ' + r.fires);
        for (const s of onAtk) assert.equal(s, 'attack:' + hit, id + ' ' + r.fires);
      }
      // 連続攻撃（強化）：全コマ
      const A2 = new HeroAnimator(); A2.setProfile(prof);
      const b2 = fakeBattle(def.weapon);
      const w2 = b2.weapons[0];
      w2.lv = 6; w2.p.amount = 3;
      let r2;
      if (def.weapon === 'aura') r2 = play(A2, b2, 3.2, dt, resolve, auraStep);
      else if (def.weapon === 'familiar') { b2.allies.push({ weapon: w2, atkT: 0.3 }); r2 = play(A2, b2, 3.2, dt, resolve, (bb, d) => { const x = bb.allies[0]; x.atkT -= d; if (x.atkT <= 0) { x.atkT = 0.6; return true; } return false; }); }
      else r2 = play(A2, b2, 3.2, dt, resolve, fireStep);
      assert.deepEqual(dedupe(framesOf(r2.seq, 'combo')).slice(0, S.combo.frames), range(S.combo.frames), id + ' combo ' + dedupe(framesOf(r2.seq, 'combo')));
      assert.equal(framesOf(r2.seq, 'attack').length, 0, id + ' 強化後は連続攻撃');

      // 回避（立ち止まって）・ダッシュ（移動入力あり）・被弾
      for (const [name, mv] of [['dodge', 0], ['dash', 1]]) {
        const A3 = new HeroAnimator(); A3.setProfile(prof);
        const b3 = fakeBattle(def.weapon); b3.enemies = []; b3.weapons[0].cdT = 99; b3.weapons[0].tickT = 99;
        b3.input = { x: mv, y: 0 };
        const { seq } = play(A3, b3, 0.7, dt, resolve, (bb) => { if (bb.t < dt * 1.5) { bb.player.dashT = 0.22; bb.player.dashDirX = 1; } else bb.player.dashT = Math.max(0, bb.player.dashT - dt); return false; });
        assert.deepEqual(dedupe(framesOf(seq, name)), range(S[name].frames), id + ' ' + name);
      }
      const A4 = new HeroAnimator(); A4.setProfile(prof);
      const b4 = fakeBattle(def.weapon); b4.enemies = []; b4.weapons[0].cdT = 99; b4.weapons[0].tickT = 99;
      const h = play(A4, b4, 0.6, dt, resolve, (bb) => { if (bb.t < dt * 1.5) bb.player.hurtT = 0.25; else bb.player.hurtT = Math.max(0, bb.player.hurtT - dt); return false; });
      assert.deepEqual(dedupe(framesOf(h.seq, 'hurt')), range(S.hurt.frames), id + ' hurt');

      // 詠唱：魔法のサブ武器（雷撃）が撃つ前から始まり、全コマ
      const A5 = new HeroAnimator(); A5.setProfile(prof);
      const b5 = fakeBattle(def.weapon); b5.weapons[0].cdT = 99; b5.weapons[0].tickT = 99;
      if (def.weapon === 'familiar') b5.weapons[0].beh = 'familiar';
      b5.weapons.push({ beh: def.weapon === 'lightning' ? 'meteor' : 'lightning', lv: 1, p: { cd: 2.2, amount: 1 }, cdT: 1.0 });
      const c = play(A5, b5, 2.5, dt, resolve, (bb, d) => { const w = bb.weapons[1]; w.cdT -= d; if (w.cdT <= 0) { w.cdT += w.p.cd; return true; } return false; });
      assert.deepEqual(dedupe(framesOf(c.seq, 'cast')).slice(0, S.cast.frames), range(S.cast.frames), id + ' cast');
      assert.ok(c.fires.some((s) => s.startsWith('cast:')), id + ' 魔法が詠唱中に出ていない ' + c.fires);

      // 必殺技：溜め → 発動 → 構え直しを 1 回、全コマ
      const A6 = new HeroAnimator(); A6.setProfile(prof);
      const b6 = fakeBattle(def.weapon); b6.weapons[0].cdT = 99; b6.weapons[0].tickT = 99;
      A6.startUlt(2.0, resolve);
      const u = play(A6, b6, 1.6, dt, resolve);
      assert.deepEqual(dedupe(framesOf(u.seq, 'ult')), range(S.ult.frames), id + ' ult');

      // 死亡・勝利：全コマを通って最後のコマで止まる
      for (const [name, set] of [['death', (bb) => { bb.player.dead = true; bb.player.deadT += dt; }], ['victory', (bb) => { bb.phase = 'clearing'; bb.clearT = (bb.clearT || 0) + dt; }]]) {
        const A7 = new HeroAnimator(); A7.setProfile(prof);
        const b7 = fakeBattle(def.weapon);
        const { seq } = play(A7, b7, 2.0, dt, resolve, (bb) => { set(bb); return false; });
        assert.deepEqual(dedupe(framesOf(seq, name)), range(S[name].frames), id + ' ' + name);
        assert.equal(seq[seq.length - 1], name + ':' + (S[name].frames - 1));
      }
    });
  }
}

test('小精霊のキャラ（ポム・メル）：精霊が増えたら詠唱。射撃・近接のサブ武器を取れば、攻撃の動作はその発射に合わせる', () => {
  for (const id of ['n_pomu', 'sr_mel']) {
    const resolve = resolverFor(id);
    const A = new HeroAnimator(); A.setProfile('support');
    const b = fakeBattle('familiar');
    b.weapons[0].cdT = 99;
    // 精霊が 1 体増える
    let added = false;
    const r = play(A, b, 1.0, 1 / 60, resolve, (bb) => { if (!added && bb.t > 0.1) { bb.allies.push({ weapon: bb.weapons[0], atkT: 0 }); added = true; } return false; });
    assert.deepEqual(dedupe(framesOf(r.seq, 'cast')), range(6), id);
    // 短剣（射撃・詠唱しない）のサブ武器：発射の瞬間に攻撃のコマ
    const A2 = new HeroAnimator(); A2.setProfile('support');
    const b2 = fakeBattle('familiar');
    b2.weapons.push({ beh: 'dagger', lv: 1, p: { cd: 1.0, amount: 1 }, cdT: 0.6 });
    const r2 = play(A2, b2, 3.0, 1 / 60, resolve, (bb, d) => { const w = bb.weapons[1]; w.cdT -= d; if (w.cdT <= 0) { w.cdT += w.p.cd; return true; } return false; });
    assert.ok(r2.fires.length >= 2);
    for (const s of r2.fires) assert.equal(s, 'attack:3', id + ' ' + r2.fires);
  }
});

test('移動中は攻撃の動作を出さず走りのまま（射撃・常駐型）。近接は振り抜きの間だけ', () => {
  for (const id of ['n_kuro', 'r_seira', 'sr_kaito']) {
    const def = CHAR_BY_ID[id], resolve = resolverFor(id);
    const A = new HeroAnimator(); A.setProfile(motionProfileFor(def));
    const b = fakeBattle(def.weapon);
    const step = def.weapon === 'aura' ? auraStep : fireStep;
    const { seq } = play(A, b, 2.5, 1 / 60, resolve, (bb, d) => { bb.player.moving = true; bb.player.x += 150 * d; return step(bb, d); });
    assert.equal(seq.filter((s) => s.startsWith('attack:') || s.startsWith('combo:')).length, 0, id);
    assert.ok(seq.filter((s) => s.startsWith('run:')).length > 100, id);
  }
});

test('近接の連続攻撃は攻撃が 2 本以上のとき：雷鳴衝（ボルグ）は Lv7 まで通常攻撃、Lv8 の二重衝撃波・進化で連続攻撃', () => {
  const resolve = resolverFor('r_bolg');
  const seen = (amount, evolved) => {
    const A = new HeroAnimator(); A.setProfile('melee');
    const b = fakeBattle('quake', 3.0);
    b.weapons[0].p.amount = amount; b.weapons[0].evolved = evolved; b.weapons[0].cdT = 0.3;
    const { seq } = play(A, b, 2.0, 1 / 60, resolve, fireStep);
    return { attack: framesOf(seq, 'attack').length > 0, combo: framesOf(seq, 'combo').length > 0 };
  };
  assert.deepEqual(seen(1, false), { attack: true, combo: false });
  assert.deepEqual(seen(2, false), { attack: false, combo: true });
  assert.deepEqual(seen(1, true), { attack: false, combo: true });
});

test('通常攻撃か連続攻撃かは武器そのものの攻撃数で決める（パッシブ・装備の弾数は数えない）：シルフィ（弾数 +2）も弓 Lv1 は通常攻撃', () => {
  const resolve = resolverFor('ssr_sylph');
  const seen = (amount, bonus) => {
    const A = new HeroAnimator(); A.setProfile('ranged');
    const b = fakeBattle('arrow', 1.35);
    b.weapons[0].p.amount = amount; b.st.amount = bonus;
    const { seq, fires } = play(A, b, 3.0, 1 / 60, resolve, fireStep);
    return { attack: framesOf(seq, 'attack').length > 0, combo: framesOf(seq, 'combo').length > 0, fires };
  };
  const lv1 = seen(1, 2);
  assert.equal(lv1.attack, true); assert.equal(lv1.combo, false);
  for (const s of lv1.fires) assert.equal(s, 'attack:3');
  const lv5 = seen(3, 2);
  assert.equal(lv5.attack, false); assert.equal(lv5.combo, true);
  for (const s of lv5.fires) assert.equal(s, 'combo:2');
});
