// 正式アニメーション（リオのスプライトシート）の再生管理を、エンジンを模した状態で確かめる
//   ・単発の動作はシートの全コマが順番に出る（60fps・30fps）
//   ・走りは進んだ距離でコマが進み、止まっていれば進まない
//   ・通常攻撃の振り抜きのコマが、武器のクールダウンが 0 になる（斬撃が出る）瞬間に表示される
//   ・死亡・勝利は最後のコマで止まる／素材が無ければ動作を始めない
//   ・正式アニメーションの姿勢には伸縮・傾き・ずれを加えない
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HeroAnimator, MOTION_SPEC } from '../../js/render/heroAnimator.js';
import { formalPose, heroPose } from '../../js/render/motion.js';
import { ANIM_FALLBACK } from '../../js/render/assets.js';
import { CHAR_MOTIONS, PENDING_MOTION_IDS } from '../../js/data/charMotions.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const E = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8')).entries;
const LIO = {};
for (const [k, e] of Object.entries(E)) if (k.startsWith('banim/n_lio_')) LIO[k.slice('banim/n_lio_'.length)] = e.frames;
/** renderer と同じ解決（ANIM_FALLBACK の順に、リオのシートがあるもの） */
const resolve = (a) => { for (const x of ANIM_FALLBACK[a] || [a]) if (LIO[x]) return { name: x, n: LIO[x] }; return null; };

/** エンジンの状態を模したもの（アニメーションが読む値だけ） */
function fakeBattle() {
  const w = { beh: 'slash', p: { cd: 1.15, amount: 1 }, cdT: 0.6, evolved: false };
  return {
    t: 0, phase: 'play', over: false, input: { x: 0, y: 0 }, st: { move: 150, cdMul: 1, amount: 0 }, weapons: [w], enemies: [],
    player: { x: 0, y: 0, face: 1, dirX: 1, dirY: 0, moving: false, hurtT: 0, dashT: 0, dashDirX: 0, dead: false, deadT: 0, buffs: {} },
    nearestEnemy() { return this.enemies[0] || null; },
  };
}
/** dt 秒ずつ進めて、表示された（sheet, frame）の並びを返す。step(b, dt) で状態を動かす */
function play(A, b, secs, dt, step) {
  const seq = [];
  for (let t = 0; t < secs; t += dt) {
    b.t += dt;
    if (step) step(b, dt);
    const o = A.update(b, dt, resolve);
    seq.push(o.sheet + ':' + o.frame);
  }
  return seq;
}
const framesOf = (seq, sheet) => seq.filter((s) => s.startsWith(sheet + ':')).map((s) => +s.split(':')[1]);
const dedupe = (a) => a.filter((v, i) => i === 0 || v !== a[i - 1]);

test('リオの 12 動作・76 コマがマニフェストに登録されている（128×128、足元 64,116、左向き）', () => {
  assert.deepEqual(LIO, { attack: 6, cast: 6, combo: 8, dash: 6, death: 6, dodge: 6, hurt: 4, idle: 4, run: 6, ult: 12, victory: 6, walk: 6 });
  assert.equal(Object.values(LIO).reduce((a, v) => a + v, 0), 76);
  for (const k of Object.keys(LIO)) {
    const e = E['banim/n_lio_' + k];
    assert.equal(e.fw, 128); assert.equal(e.fh, 128); assert.equal(e.ax, 64); assert.equal(e.ay, 116);
    assert.equal(e.face, -1); assert.equal(e.px, 1); assert.equal(e.w, e.frames * 128);
    assert.ok(fs.existsSync(path.join(ROOT, 'assets', e.f)), e.f);
  }
  // 正式アニメーションがあるのは js/data/charMotions.js で ready のキャラだけ。修正版待ち（pending）のキャラには無い
  //（ミナは minaAnimator.test.mjs、ほかの 21 体は charMotions.test.mjs）
  const withAnim = new Set(Object.keys(E).filter((k) => k.startsWith('banim/')).map((k) => k.slice(6).replace(/_[a-z]+$/, '')));
  for (const id of withAnim) assert.equal(CHAR_MOTIONS[id] && CHAR_MOTIONS[id].status, 'ready', id);
  for (const id of PENDING_MOTION_IDS) assert.ok(!withAnim.has(id), id);
});

for (const fps of [60, 30]) {
  const dt = 1 / fps;
  test(`立ち止まった通常攻撃：予備動作→振り抜き→構え直しの 6 コマが順番に出る（${fps}fps）`, () => {
    const A = new HeroAnimator(), b = fakeBattle();
    b.enemies.push({ x: -60, y: 0 });
    let fireFrame = null;
    const seq = play(A, b, 1.0, dt, (b, d) => {
      const w = b.weapons[0];
      w.cdT -= d;
      if (w.cdT <= 0) { w.cdT += w.p.cd; fireFrame = 'pending'; }
    });
    // 予備動作が先に始まり、斬撃の瞬間に 4 コマ目（振り抜き）が出ている
    const at = framesOf(seq, 'attack');
    assert.deepEqual(dedupe(at), [0, 1, 2, 3, 4, 5]);
    assert.ok(fireFrame);
    // 斬撃が出た更新でのコマを調べる
    const A2 = new HeroAnimator(), b2 = fakeBattle();
    b2.enemies.push({ x: -60, y: 0 });
    let shown = null;
    for (let t = 0; t < 1; t += dt) {
      b2.t += dt;
      const w = b2.weapons[0];
      w.cdT -= dt;
      let fired = false;
      if (w.cdT <= 0) { w.cdT += w.p.cd; fired = true; }
      const o = A2.update(b2, dt, resolve);
      if (fired) { shown = o.sheet + ':' + o.frame; assert.equal(o.face, -1, '敵のいる左を向いて振る'); break; }
    }
    assert.equal(shown, 'attack:' + MOTION_SPEC.attack.hit, '斬撃と同時に振り抜きのコマ');
  });

  test(`連続攻撃（斬撃 2 本）は 8 コマ、回避・ダッシュ・被弾・詠唱も全コマ（${fps}fps）`, () => {
    // 連続攻撃
    let A = new HeroAnimator(), b = fakeBattle();
    b.weapons[0].p.amount = 2;
    let seq = play(A, b, 1.0, dt, (b, d) => { const w = b.weapons[0]; w.cdT -= d; if (w.cdT <= 0) w.cdT += w.p.cd; });
    assert.deepEqual(dedupe(framesOf(seq, 'combo')), [0, 1, 2, 3, 4, 5, 6, 7]);
    // 回避（立ち止まって）
    A = new HeroAnimator(); b = fakeBattle(); b.weapons = [];
    seq = play(A, b, 0.6, dt, (b, d) => { if (b.t < d * 1.5) { b.player.dashT = 0.17; } else b.player.dashT = Math.max(0, b.player.dashT - d); });
    assert.deepEqual(dedupe(framesOf(seq, 'dodge')), [0, 1, 2, 3, 4, 5]);
    // ダッシュ（移動入力あり → 押した直後に止まる）
    A = new HeroAnimator(); b = fakeBattle(); b.weapons = [];
    seq = play(A, b, 0.6, dt, (b, d) => {
      if (b.t < d * 1.5) { b.input.x = 1; b.player.dashT = 0.17; b.player.dashDirX = 1; } else { b.input.x = 0; b.player.dashT = Math.max(0, b.player.dashT - d); }
      if (b.player.dashT > 0) b.player.x += 900 * d;
    });
    assert.deepEqual(dedupe(framesOf(seq, 'dash')), [0, 1, 2, 3, 4, 5]);
    // 被弾
    A = new HeroAnimator(); b = fakeBattle(); b.weapons = [];
    seq = play(A, b, 0.4, dt, (b, d) => { if (b.t < d * 1.5) b.player.hurtT = 0.25; else b.player.hurtT = Math.max(0, b.player.hurtT - d); });
    assert.deepEqual(dedupe(framesOf(seq, 'hurt')), [0, 1, 2, 3]);
    // 詠唱：魔法のサブ武器が撃ったとき（立ち止まっていて、次の斬撃まで時間がある）
    A = new HeroAnimator(); b = fakeBattle(); b.weapons[0].cdT = 5;
    b.weapons.push({ beh: 'bolt', p: { cd: 1 }, cdT: 0.05 });
    seq = play(A, b, 0.7, dt, (b, d) => { for (const w of b.weapons) { w.cdT -= d; if (w.cdT <= 0) w.cdT += w.p.cd; } });
    assert.deepEqual(dedupe(framesOf(seq, 'cast')), [0, 1, 2, 3, 4, 5]);
  });

  test(`必殺技は 12 コマ（連続斬りの部分は斬撃の回数に合わせて 2 回）、死亡・勝利は最後のコマで止まる（${fps}fps）`, () => {
    let A = new HeroAnimator(), b = fakeBattle(); b.weapons = [];
    A.startUlt(1.5, resolve);
    let seq = play(A, b, 1.7, dt);
    const u = dedupe(framesOf(seq, 'ult'));
    assert.deepEqual(u, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 4, 5, 6, 7, 8, 9, 10, 11]);
    // 死亡（エンジンの deadT で進む）
    A = new HeroAnimator(); b = fakeBattle(); b.player.dead = true;
    seq = play(A, b, 1.6, dt, (b, d) => { b.player.deadT += d; });
    assert.deepEqual(dedupe(framesOf(seq, 'death')), [0, 1, 2, 3, 4, 5]);
    assert.equal(seq[seq.length - 1], 'death:5');
    // 勝利（クリア演出の時間で 1 回）
    A = new HeroAnimator(); b = fakeBattle(); b.phase = 'clearing'; b.clearT = 0;
    seq = play(A, b, 2.4, dt, (b, d) => { b.clearT += d; });
    assert.deepEqual(dedupe(framesOf(seq, 'victory')), [0, 1, 2, 3, 4, 5]);
    assert.equal(seq[seq.length - 1], 'victory:5');
  });
}

test('走りは進んだ距離でコマが進む（速いほど速く、止まれば待機）。ゆっくりなら歩き', () => {
  const run = (speed, secs) => {
    const A = new HeroAnimator(), b = fakeBattle(); b.weapons = [];
    const seq = play(A, b, secs, 1 / 60, (b, d) => { b.player.moving = speed > 0; b.input.x = speed > 0 ? 1 : 0; b.player.x += speed * d; });
    return seq;
  };
  const slow = run(150, 1.0), fast = run(225, 1.0);
  const changes = (seq) => dedupe(seq).length;
  assert.ok(changes(fast) > changes(slow) * 1.3, '速いと足の運びも速い ' + changes(slow) + ' → ' + changes(fast));
  assert.deepEqual([...new Set(framesOf(slow, 'run'))].sort(), [0, 1, 2, 3, 4, 5]);
  // 基本速度では 1 コマおよそ 80ms（提供の目安どおり）
  const per = 1.0 / (framesOf(slow, 'run').length ? dedupe(framesOf(slow, 'run')).length : 1);
  assert.ok(per > 0.06 && per < 0.11, '1 コマ ' + per.toFixed(3) + ' 秒');
  // スティックを浅く倒す（速度 24＝最高の 16%）と歩き
  const walk = run(24, 2.0);
  assert.ok(framesOf(walk, 'walk').length > 0 && framesOf(walk, 'run').length === 0);
  assert.deepEqual([...new Set(framesOf(walk, 'walk'))].sort(), [0, 1, 2, 3, 4, 5]);
  // 止まっていれば待機
  const idle = run(0, 1.0);
  assert.ok(idle.every((s) => s.startsWith('idle:')));
});

test('素材が無いキャラでは動作を始めない（静止画＋仮アニメーションに戻る）／姿勢は変形しない', () => {
  const A = new HeroAnimator(), b = fakeBattle();
  const none = () => null;
  A.startUlt(1.5, none);
  const o = A.update(b, 1 / 60, none);
  assert.equal(o.anim, 'idle');
  assert.equal(A.act, null);
  for (const a of ['idle', 'run', 'walk', 'attack', 'combo', 'cast', 'dash', 'dodge', 'ult', 'hurt', 'death', 'victory']) {
    for (const k of [0, 0.3, 0.7, 1]) {
      const P = formalPose(a, k);
      assert.equal(P.sx, 1); assert.equal(P.sy, 1); assert.equal(P.rot, 0); assert.equal(P.dx, 0); assert.equal(P.dy, 0);
      assert.deepEqual(heroPose(a, k, 1.23, true), P);
    }
  }
});
