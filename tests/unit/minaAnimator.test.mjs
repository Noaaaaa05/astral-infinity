// ミナ（魔術師）の正式アニメーションの再生管理を、エンジンを模した状態で確かめる
//   ・12 動作 76 コマがマニフェストに登録され、職業から魔術師の再生設定（mage）が選ばれる
//   ・通常攻撃：杖を振り上げるコマ（4 コマ目）が魔弾の発射と同じ更新で出る。敵のいる側を向く（60fps・30fps）
//   ・連続攻撃（魔弾 3 発以上）：杖を突き出すコマ（3・5・6 コマ目）が 1 発ずつの発射（0.07 秒おき）に合う
//   ・移動中は攻撃の動作を始めず走りのまま（杖先の光の合図だけ）／溜めの途中で動けばすぐ走りへ
//   ・詠唱：サブ武器の魔法が出る瞬間に杖を掲げるコマ（4 コマ目）／必殺技：溜め→振り上げ→掲げたまま→構え直し
//   ・リオ（剣士）の再生設定は変わらない
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HeroAnimator, MOTION_SPEC, MAGE_SPEC, motionProfileFor } from '../../js/render/heroAnimator.js';
import { ANIM_FALLBACK } from '../../js/render/assets.js';
import { CHARACTERS } from '../../js/data/characters.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const E = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8')).entries;
const MINA = {};
for (const [k, e] of Object.entries(E)) if (k.startsWith('banim/n_mina_')) MINA[k.slice('banim/n_mina_'.length)] = e.frames;
const resolve = (a) => { for (const x of ANIM_FALLBACK[a] || [a]) if (MINA[x]) return { name: x, n: MINA[x] }; return null; };

/** エンジンの状態を模したもの（魔弾が主武器） */
function fakeBattle() {
  const w = { beh: 'bolt', p: { cd: 1.0, amount: 1 }, cdT: 0.6, evolved: false };
  return {
    t: 0, phase: 'play', over: false, input: { x: 0, y: 0 }, st: { move: 150, cdMul: 1, amount: 0 }, weapons: [w], enemies: [],
    player: { x: 0, y: 0, face: 1, dirX: 1, dirY: 0, moving: false, hurtT: 0, dashT: 0, dashDirX: 0, dead: false, deadT: 0, buffs: {} },
    nearestEnemy() { return this.enemies[0] || null; },
  };
}
const mage = () => new HeroAnimator('mage');
/** 武器のクールダウンをエンジンと同じように進める（撃った更新で fired を記録） */
function tickWeapons(b, d, log) {
  for (let i = 0; i < b.weapons.length; i++) {
    const w = b.weapons[i];
    w.cdT -= d;
    if (w.cdT <= 0) { w.cdT += w.p.cd; if (log) log.push({ i, t: b.t }); }
  }
}
function play(A, b, secs, dt, step) {
  const seq = [];
  for (let t = 0; t < secs; t += dt) {
    b.t += dt;
    if (step) step(b, dt);
    const o = A.update(b, dt, resolve);
    seq.push({ t: b.t, s: o.sheet + ':' + o.frame, anim: o.anim, sheet: o.sheet, frame: o.frame, face: o.face });
  }
  return seq;
}
const framesOf = (seq, sheet) => seq.filter((o) => o.sheet === sheet).map((o) => o.frame);
const dedupe = (a) => a.filter((v, i) => i === 0 || v !== a[i - 1]);

test('ミナの 12 動作・76 コマがマニフェストに登録され、魔術師の再生設定が選ばれる', () => {
  assert.deepEqual(MINA, { attack: 6, cast: 6, combo: 8, dash: 6, death: 6, dodge: 6, hurt: 4, idle: 4, run: 6, ult: 12, victory: 6, walk: 6 });
  assert.equal(Object.values(MINA).reduce((a, v) => a + v, 0), 76);
  for (const k of Object.keys(MINA)) {
    const e = E['banim/n_mina_' + k];
    assert.equal(e.fw, 128); assert.equal(e.fh, 128); assert.equal(e.ax, 64); assert.equal(e.ay, 116);
    assert.equal(e.face, -1); assert.equal(e.px, 1); assert.equal(e.bh, 99); assert.equal(e.w, e.frames * 128);
    assert.ok(fs.existsSync(path.join(ROOT, 'assets', e.f)), e.f);
  }
  const mina = CHARACTERS.find((c) => c.id === 'n_mina'), lio = CHARACTERS.find((c) => c.id === 'n_lio');
  assert.equal(mina.weapon, 'bolt'); assert.equal(mina.ult.type, 'meteor');
  assert.equal(motionProfileFor(mina), 'mage');
  assert.equal(motionProfileFor(lio), 'sword');
  // リオの設定（剣士）は変わらない。魔術師の設定は別
  assert.equal(new HeroAnimator().spec, MOTION_SPEC);
  assert.equal(mage().spec, MAGE_SPEC);
  assert.deepEqual(MOTION_SPEC.attack, { ms: [60, 60, 55, 85, 75, 85], hit: 3, moveFrom: 2, moveTo: 4, prio: 2 });
});

for (const fps of [60, 30]) {
  const dt = 1 / fps;
  test(`通常攻撃（魔弾 1〜2 発）：構え→溜め→振り上げて発射→残心→構え直しの 6 コマ。発射の更新で 4 コマ目（${fps}fps）`, () => {
    for (const [ex, face, amount] of [[-200, -1, 1], [200, 1, 1], [-200, -1, 2]]) {
      const A = mage(), b = fakeBattle();
      b.enemies.push({ x: ex, y: 30 });
      b.weapons[0].p.amount = amount;
      const fires = [];
      const seq = play(A, b, 1.0, dt, (b, d) => tickWeapons(b, d, fires));
      assert.deepEqual(dedupe(framesOf(seq, 'attack')), [0, 1, 2, 3, 4, 5], 'amount ' + amount);
      assert.ok(fires.length >= 1);
      const at = seq.find((o) => Math.abs(o.t - fires[0].t) < 1e-9);
      assert.equal(at.s, 'attack:' + MAGE_SPEC.attack.hit, '発射と同時に杖を振り上げるコマ');
      assert.equal(at.face, face, '敵のいる側を向いて撃つ');
      assert.equal(A.sig.shot, fires.filter((f) => f.i === 0).length, '発射の合図（杖先の光）');
    }
  });

  test(`連続攻撃（魔弾 3 発以上）：8 コマ。突き出すコマが 1 発ずつの発射（0.07 秒おき）に合う（${fps}fps）`, () => {
    const A = mage(), b = fakeBattle();
    b.enemies.push({ x: -150, y: 0 });
    b.weapons[0].p.amount = 3;
    const fires = [];
    const seq = play(A, b, 1.0, dt, (b, d) => tickWeapons(b, d, fires));
    assert.deepEqual(dedupe(framesOf(seq, 'combo')), [0, 1, 2, 3, 4, 5, 6, 7]);
    const t0 = fires[0].t;
    // k 発目が出る最初の更新で、k 番目の突き出しのコマが出ている
    MAGE_SPEC.combo.hits.forEach((h, k) => {
      const o = seq.find((q) => q.t >= t0 + k * 0.07 - 1e-9);
      assert.equal(o.s, 'combo:' + h, (k + 1) + ' 発目');
    });
  });

  test(`移動中は走りのまま撃つ（攻撃の動作で足を止めない）。溜めの途中で動けばすぐ走りへ（${fps}fps）`, () => {
    let A = mage(), b = fakeBattle();
    b.enemies.push({ x: -150, y: 0 });
    const fires = [];
    let seq = play(A, b, 1.6, dt, (b, d) => { tickWeapons(b, d, fires); b.player.moving = true; b.input.x = 1; b.player.x += 150 * d; });
    assert.ok(fires.length >= 1);
    // 走り出し（速度が上がるまでの数フレーム）以降はずっと走り
    assert.ok(seq.filter((o) => o.t > 0.15).every((o) => o.sheet === 'run'), '走りのまま');
    assert.ok(fires.some((f) => f.t > 0.15));
    assert.equal(A.sig.shot, fires.length, '撃つたびに杖先の光の合図');
    // 立ち止まって溜め始めた直後に動き出す
    A = mage(); b = fakeBattle(); b.enemies.push({ x: -150, y: 0 }); b.weapons[0].cdT = 0.35;
    seq = play(A, b, 0.5, dt, (b, d) => {
      tickWeapons(b, d);
      const go = b.t > 0.25;
      b.player.moving = go; b.input.x = go ? 1 : 0; if (go) b.player.x += 150 * d;
    });
    const firstRun = seq.findIndex((o) => o.sheet === 'run');
    assert.ok(seq.slice(0, firstRun).some((o) => o.sheet === 'attack'), '止まっている間は溜め');
    assert.ok(firstRun >= 0 && seq[firstRun].t < 0.25 + 0.1, '動き出したらすぐ走る');
  });

  test(`詠唱：サブ武器の魔法が出る更新で杖を掲げるコマ（4 コマ目）。全 6 コマ（${fps}fps）`, () => {
    const A = mage(), b = fakeBattle();
    b.weapons[0].cdT = 5; // 主武器はしばらく撃たない
    b.weapons.push({ beh: 'lightning', p: { cd: 3 }, cdT: 0.5 });
    const fires = [];
    const seq = play(A, b, 1.2, dt, (b, d) => tickWeapons(b, d, fires));
    assert.deepEqual(dedupe(framesOf(seq, 'cast')), [0, 1, 2, 3, 4, 5]);
    const f = fires.find((q) => q.i === 1);
    const at = seq.find((o) => Math.abs(o.t - f.t) < 1e-9);
    assert.equal(at.s, 'cast:' + MAGE_SPEC.cast.peak, '魔法が出る瞬間に杖を掲げる');
    assert.equal(A.sig.castPeak, 1);
  });

  test(`必殺技（ちいさな流星 2.2 秒）：溜め→振り上げ→掲げたまま（6〜9 を繰り返す）→構え直し。回避・被弾・死亡・勝利も全コマ（${fps}fps）`, () => {
    let A = mage(), b = fakeBattle(); b.weapons = [];
    A.startUlt(2.2, resolve);
    let seq = play(A, b, 2.4, dt);
    const u = dedupe(framesOf(seq, 'ult'));
    assert.deepEqual(u, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 6, 7, 8, 9, 6, 7, 8, 9, 10, 11]);
    // 杖を掲げたコマに入った瞬間の合図（流星・魔法陣の演出をここに合わせる）
    assert.equal(A.sig.ultPeak, 1);
    const first6 = seq.find((o) => o.s === 'ult:6');
    assert.ok(first6.t > 0.4 && first6.t < 0.55, '掲げるまで ' + first6.t.toFixed(3) + ' 秒');
    const lastUlt = seq.filter((o) => o.sheet === 'ult').pop();
    assert.ok(Math.abs(lastUlt.t - 2.2) < dt * 1.5, '必殺技の長さ（2.2 秒）で終わる');
    // 回避・ダッシュ・被弾
    A = mage(); b = fakeBattle(); b.weapons = [];
    seq = play(A, b, 0.6, dt, (b, d) => { if (b.t < d * 1.5) b.player.dashT = 0.17; else b.player.dashT = Math.max(0, b.player.dashT - d); });
    assert.deepEqual(dedupe(framesOf(seq, 'dodge')), [0, 1, 2, 3, 4, 5]);
    A = mage(); b = fakeBattle(); b.weapons = [];
    seq = play(A, b, 0.6, dt, (b, d) => {
      if (b.t < d * 1.5) { b.input.x = 1; b.player.dashT = 0.17; b.player.dashDirX = 1; } else { b.input.x = 0; b.player.dashT = Math.max(0, b.player.dashT - d); }
      if (b.player.dashT > 0) b.player.x += 900 * d;
    });
    assert.deepEqual(dedupe(framesOf(seq, 'dash')), [0, 1, 2, 3, 4, 5]);
    A = mage(); b = fakeBattle(); b.weapons = [];
    seq = play(A, b, 0.4, dt, (b, d) => { if (b.t < d * 1.5) b.player.hurtT = 0.25; else b.player.hurtT = Math.max(0, b.player.hurtT - d); });
    assert.deepEqual(dedupe(framesOf(seq, 'hurt')), [0, 1, 2, 3]);
    A = mage(); b = fakeBattle(); b.player.dead = true;
    seq = play(A, b, 1.6, dt, (b, d) => { b.player.deadT += d; });
    assert.deepEqual(dedupe(framesOf(seq, 'death')), [0, 1, 2, 3, 4, 5]);
    assert.equal(seq[seq.length - 1].s, 'death:5');
    A = mage(); b = fakeBattle(); b.phase = 'clearing'; b.clearT = 0;
    seq = play(A, b, 2.4, dt, (b, d) => { b.clearT += d; });
    assert.deepEqual(dedupe(framesOf(seq, 'victory')), [0, 1, 2, 3, 4, 5]);
    assert.equal(seq[seq.length - 1].s, 'victory:5');
  });

  test(`魔導嵐（進化・0.2 秒ごとの連射）：撃つたびに突き出すコマが出る（${fps}fps）`, () => {
    const A = mage(), b = fakeBattle();
    b.enemies.push({ x: -150, y: 0 });
    Object.assign(b.weapons[0], { evolved: true, p: { cd: 0.22, amount: 1 }, cdT: 0.1 });
    const fires = [];
    const seq = play(A, b, 2.0, dt, (b, d) => tickWeapons(b, d, fires));
    assert.ok(fires.length >= 8);
    for (const f of fires) {
      const o = seq.find((q) => Math.abs(q.t - f.t) < 1e-9);
      assert.equal(o.sheet, 'combo');
      assert.ok(MAGE_SPEC.combo.hits.includes(o.frame), '発射の更新で突き出すコマ（' + o.frame + '）');
    }
  });
}

test('立ち止まって撃った後は狙った向きのまま待つ（撃つたびに振り返らない）。動き出したら進む向きへ', () => {
  const A = mage(), b = fakeBattle();
  b.player.face = 1; // 最後に右へ歩いていた
  b.enemies.push({ x: -200, y: 0 }); // 敵は左
  const seq = play(A, b, 2.5, 1 / 60, (b, d) => tickWeapons(b, d));
  const after = seq.filter((o) => o.t > 0.6);
  assert.ok(after.some((o) => o.sheet === 'idle'), '攻撃の合間に待機がある');
  assert.ok(after.every((o) => o.face === -1), '攻撃の合間も左（敵の方）を向いたまま');
  // 右へ動き出すと右を向く
  const run = play(A, b, 0.4, 1 / 60, (b, d) => { tickWeapons(b, d); b.player.moving = true; b.player.face = 1; b.input.x = 1; b.player.x += 150 * d; });
  assert.equal(run[run.length - 1].face, 1);
  assert.equal(run[run.length - 1].sheet, 'run');
});

test('歩行・走行・待機は剣士と同じく進んだ距離・時間で全コマ', () => {
  const run = (speed, secs) => {
    const A = mage(), b = fakeBattle(); b.weapons = [];
    return play(A, b, secs, 1 / 60, (b, d) => { b.player.moving = speed > 0; b.input.x = speed > 0 ? 1 : 0; b.player.x += speed * d; });
  };
  assert.deepEqual([...new Set(framesOf(run(150, 1.0), 'run'))].sort(), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([...new Set(framesOf(run(24, 2.0), 'walk'))].sort(), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([...new Set(framesOf(run(0, 1.0), 'idle'))].sort(), [0, 1, 2, 3]);
});
