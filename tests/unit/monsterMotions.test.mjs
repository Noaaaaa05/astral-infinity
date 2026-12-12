// 通常モンスター 16 体の戦闘モーション（共通モンスターアニメーション管理）
//   ・js/data/monsterMotions.js：素材の仮 ID ⇔ 正式なゲーム内 ID が 1 対 1。既存の敵（ENEMIES）を増やさない・変えない
//   ・マニフェスト：16 体 × 12 動作 = 192 シート、1,059 コマ。コマ数は提供 CSV・各 JSON と同じ。足元・大きさ・向きも登録どおり
//   ・登録の「当たる・放つコマ」がシートの中にある。使う動作の一覧が素材にある
//   ・MonsterAnimator（描画側だけの状態）：出現 → 待機・移動、体当たりの当たるコマ＝接触ダメージの瞬間、
//     矢・魔法陣の放つコマ＝発射の瞬間、被弾は連続しても 1 回、死亡 → 消滅の順、画面外は間引き、30fps・60fps で全コマが出る
//   ・エンジンの敵オブジェクトの戦闘用の値（hp・atk・speed・状態）を書き換えない
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MONSTER_ACTS, MONSTER_TIERS, MONSTER_MOTIONS, monsterMotion, monsterIdOfSrc, monsterFace, usedMonsterActs } from '../../js/data/monsterMotions.js';
import { ENEMIES } from '../../js/data/enemies.js';
import { MonsterAnimator, MON_PRIO, corpseFrame, corpseLength } from '../../js/render/monsterAnimator.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const E = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8')).entries;
const DIR = path.join(ROOT, 'assets/battle/monster_animations');
const CSV = fs.readFileSync(path.join(ROOT, 'assets/_source/motion/normal16/monster_motion_index.csv'), 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/).slice(1)
  .map((l) => { const [src, , act, want, n, f] = l.split(','); return { src, act, want: +want, n: +n, f }; });
/** 提供 ZIP の仮 ID → 正式 ID（ENEMIES の定義順） */
const MAP = {
  n_green_slime: 'slime', n_devil_bat: 'bat', n_goblin_clubber: 'goblin', n_poison_mushroom: 'mushroom',
  n_wild_boar: 'boar', n_skeleton_archer: 'archer', n_ghost: 'wisp', n_treant: 'treant',
  n_magma_beetle: 'bomber', n_goblin_mage: 'caster', n_thunder_jelly: 'jelly', n_ice_slime: 'slimelet',
  n_frost_wolf: 'wolf', n_treasure_goblin: 'goldgob', n_golden_slime: 'minislime', n_demon_bat: 'thornbat',
};
const IDS = Object.keys(MONSTER_MOTIONS);
const info = (type, act) => { const e = E['manim/' + type + '_' + act]; return e ? { n: e.frames || 1, ms: e.ms || 100 } : null; };

test('対応表：16 体が既存の敵に 1 対 1 で紐付き、敵は増えていない（ENEMIES の 16 体そのまま）', () => {
  assert.equal(IDS.length, 16);
  assert.deepEqual(IDS, Object.keys(ENEMIES), 'ENEMIES と同じ 16 体・同じ並び');
  assert.equal(Object.keys(ENEMIES).length, 16, '敵を追加していない');
  for (const [src, id] of Object.entries(MAP)) {
    assert.equal(MONSTER_MOTIONS[id].src, src, id);
    assert.equal(monsterIdOfSrc(src), id);
    assert.equal(monsterMotion(id).tier, 'normal');
  }
  assert.equal(new Set(IDS.map((id) => MONSTER_MOTIONS[id].src)).size, 16, '素材の重複なし');
  assert.equal(monsterMotion('x_unknown'), null);
  assert.equal(monsterIdOfSrc('n_unknown'), null);
  // 今後の強敵・巨大ボス・隠しボスの置き場所
  assert.deepEqual(Object.keys(MONSTER_TIERS), ['normal', 'elite', 'giant', 'hidden']);
  assert.deepEqual(Object.values(MONSTER_TIERS).map((t) => t.planned), [16, 16, 16, 8]);
  assert.equal(MONSTER_TIERS.normal.dir, 'battle/monster_animations');
  assert.deepEqual(MONSTER_ACTS, ['idle', 'move', 'run', 'attack', 'special', 'cast', 'hurt', 'death', 'spawn', 'despawn', 'unique_a', 'unique_b']);
});

test('マニフェスト：192 シート・1,059 コマ。コマ数は提供 CSV と各 JSON と同じ。足元・大きさ・向き', () => {
  let sheets = 0, frames = 0;
  for (const id of IDS) {
    const S = MONSTER_MOTIONS[id];
    const J = JSON.parse(fs.readFileSync(path.join(DIR, S.src + '.motion.json'), 'utf8'));
    for (const act of MONSTER_ACTS) {
      const e = E['manim/' + id + '_' + act];
      assert.ok(e, id + ' ' + act);
      const row = CSV.find((r) => r.src === S.src && r.act === act);
      assert.ok(row, S.src + ' ' + act + ' が CSV に無い');
      assert.equal(e.frames, row.n, id + ' ' + act + ' CSV');
      assert.equal(e.frames, J.actions[act].frame_count, id + ' ' + act + ' JSON');
      assert.equal(e.f, 'battle/monster_animations/' + S.src + '_' + act + '.webp');
      assert.ok(fs.existsSync(path.join(ROOT, 'assets', e.f)), e.f);
      assert.equal(e.w, e.frames * 128); assert.equal(e.h, 128); assert.equal(e.fw, 128); assert.equal(e.fh, 128);
      assert.deepEqual([e.ax, e.ay], J.actions[act].anchor_px);
      assert.equal(e.ms, J.actions[act].preview_frame_ms);
      assert.equal(!!e.loop, !!J.actions[act].loop);
      assert.equal(e.bh, S.bodyPx);
      assert.equal(e.face || 1, monsterFace(id), id + ' 向き');
      sheets++; frames += e.frames;
    }
    assert.equal(J.frame_total, MONSTER_ACTS.reduce((s, a) => s + J.actions[a].frame_count, 0), S.src + ' frame_total');
  }
  assert.equal(sheets, 192);
  assert.equal(frames, 1059);
  // CSV の目標コマ数（target_count）と違う 17 シートは、実際のコマ数（actual_count＝JSON の frame_count）を使う
  assert.equal(CSV.filter((r) => r.n !== r.want).length, 17);
  // 素材の向き：右向きは反転なし、左向き（鬼火・爆弾虫）は face -1
  assert.equal(monsterFace('wisp'), -1); assert.equal(monsterFace('bomber'), -1); assert.equal(monsterFace('bat'), 1);
});

test('登録：当たる・放つコマがシートの中にあり、使う動作はすべて素材がある', () => {
  for (const id of IDS) {
    const S = MONSTER_MOTIONS[id];
    for (const k of ['strike', 'eliteStrike', 'shot', 'eliteShot', 'fuse', 'eliteFuse']) {
      if (!S[k]) continue;
      const I = info(id, S[k].act);
      assert.ok(I, id + ' ' + k);
      assert.ok(S[k].at > 0 && S[k].at < I.n, `${id} ${k}.at=${S[k].at} / ${I.n} コマ`);
    }
    for (const a of usedMonsterActs(id)) assert.ok(MONSTER_ACTS.includes(a) && info(id, a), id + ' ' + a);
    for (const a of ['idle', 'move', 'hurt', 'death', 'spawn', 'despawn']) assert.ok(usedMonsterActs(id).includes(a), id + ' ' + a);
    assert.ok(S.bodyPx > 40 && S.bodyPx <= 128, id + ' bodyPx');
    assert.ok(['right', 'left', 'front'].includes(S.facing), id + ' facing');
  }
  // AI ごとの場面：撃つ敵は shot、突進は aim/dash、自爆は fuse、逃げる敵は run と逃走
  for (const id of ['mushroom', 'archer', 'wisp', 'caster']) assert.ok(MONSTER_MOTIONS[id].shot, id);
  assert.ok(MONSTER_MOTIONS.boar.aim && MONSTER_MOTIONS.boar.dash === 'run');
  assert.ok(MONSTER_MOTIONS.bomber.fuse && !MONSTER_MOTIONS.bomber.strike, '爆弾虫は触れる前に自爆が始まる');
  assert.ok(MONSTER_MOTIONS.goldgob.flee === 'run' && MONSTER_MOTIONS.goldgob.escape && !MONSTER_MOTIONS.goldgob.strike, '宝ゴブリンは攻撃しない');
  for (const id of ['bat', 'wisp', 'jelly', 'thornbat']) assert.ok(MONSTER_MOTIONS[id].fly, id + ' は浮く');
});

// ---------------- 偽の戦闘で MonsterAnimator を動かす ----------------
function world() {
  const b = { t: 0, phase: 'play', timeStop: 0, enemies: [], player: { x: 0, y: 0, r: 12, hurtT: 0, dead: false } };
  const A = new MonsterAnimator(info);
  return { b, A };
}
let nid = 1;
function mk(b, type, o = {}) {
  const d = ENEMIES[type];
  const e = { id: nid++, type, def: d, x: 300, y: 0, r: d.r, atk: d.atk, speed: d.speed, hp: d.hp, phase: 0.3, t: 0, hitFlash: 0, shootT: 2, stateT: 0, state: 'walk', face: -1, elite: false, ...o };
  b.enemies.push(e);
  return e;
}
/** dt 秒進めて 1 フレーム描く。fn で敵を動かす */
function frame(W, dt, fn) {
  W.b.t += dt;
  if (fn) fn(dt);
  W.A.begin(W.b);
  for (const e of W.b.enemies) if (!e.dead) W.A.update(e, true);
}
const snap = (e) => JSON.stringify({ hp: e.hp, atk: e.atk, speed: e.speed, x: e.x, y: e.y, r: e.r, state: e.state, shootT: e.shootT, stateT: e.stateT });

for (const fps of [60, 30]) {
  const dt = 1 / fps;
  test(`出現 → 待機：出現の全コマが順に出てから待機（${fps}fps）`, () => {
    for (const id of IDS) {
      const W = world();
      const e = mk(W.b, id, { x: 400 });
      const seen = [];
      for (let i = 0; i < fps * 2; i++) { frame(W, dt); seen.push(e.ma.act + ':' + e.ma.f); }
      const sp = seen.filter((s) => s.startsWith('spawn:')).map((s) => +s.split(':')[1]);
      assert.deepEqual([...new Set(sp)], [...Array(info(id, 'spawn').n).keys()], id + ' spawn');
      assert.equal(seen[0].split(':')[0], 'spawn', id);
      assert.ok(seen.slice(-5).every((s) => !s.startsWith('spawn')), id + ' 出現のあとは待機・動作');
    }
  });

  test(`体当たり：近づくと予備動作、接触ダメージの瞬間に当たるコマ（${fps}fps・通常と強敵）`, () => {
    for (const id of IDS) {
      const S = MONSTER_MOTIONS[id];
      for (const elite of [false, true]) {
        const sk = elite && S.eliteStrike ? S.eliteStrike : S.strike;
        if (!sk) continue;
        const W = world();
        const r = ENEMIES[id].r * (elite ? 1.5 : 1);
        const e = mk(W.b, id, { x: r + 12 + 70, elite, r });
        for (let i = 0; i < fps; i++) frame(W, dt); // 出現を終える
        const before = snap(e);
        let hitF = null, wind = false;
        for (let i = 0; i < fps * 6 && hitF === null; i++) {
          frame(W, dt, (dt) => {
            const p = W.b.player, g = Math.hypot(e.x - p.x, e.y - p.y) - (e.r + p.r);
            if (g > -6) e.x -= e.speed * dt;
            // エンジンと同じ：d < e.r + p.r - 4 で接触ダメージ（hurtT が立つ）
            if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + p.r - 4 && p.hurtT <= 0) p.hurtT = 0.25;
          });
          if (e.ma.act === sk.act && e.ma.f < sk.at) wind = true;
          if (W.b.player.hurtT === 0.25 && W.A.hitBy === e) hitF = e.ma.act + ':' + e.ma.f;
        }
        assert.equal(hitF, sk.act + ':' + sk.at, `${id}${elite ? '（強敵）' : ''} 当たった瞬間のコマ`);
        assert.ok(wind, id + ' 予備動作');
        // 戦闘用の値は描画で変わらない（動かしたのはテストの側だけ）
        const after = JSON.parse(snap(e)), b0 = JSON.parse(before);
        for (const k of ['hp', 'atk', 'speed', 'r', 'state', 'shootT', 'stateT']) assert.equal(after[k], b0[k], id + ' ' + k);
      }
    }
  });

  test(`発射：矢・胞子・火の玉・魔法陣が出た瞬間に放つコマ（${fps}fps・通常と強敵）`, () => {
    for (const id of ['mushroom', 'archer', 'wisp', 'caster']) {
      const S = MONSTER_MOTIONS[id];
      for (const elite of [false, true]) {
        const sp = elite && S.eliteShot ? S.eliteShot : S.shot;
        const W = world();
        const e = mk(W.b, id, { x: 160, elite, shootT: 1.2, stateT: 1.2, cast: 0 });
        for (let i = 0; i < fps * 0.5; i++) frame(W, dt);
        const seq = [];
        let fired = null;
        for (let i = 0; i < fps * 2 && !fired; i++) {
          frame(W, dt, (dt) => {
            if (id === 'caster') { e.stateT -= dt; if (e.stateT <= 0) { e.stateT = 3.6; e.cast = 0.5; } else if (e.cast > 0) e.cast -= dt; }
            else { e.shootT -= dt; if (e.shootT <= 0) e.shootT = 2.4; }
          });
          seq.push(e.ma.act + ':' + e.ma.f);
          if (id === 'caster' ? e.cast === 0.5 : e.shootT === 2.4) fired = e.ma.act + ':' + e.ma.f;
        }
        assert.equal(fired, sp.act + ':' + sp.at, `${id}${elite ? '（強敵）' : ''} 放つコマ`);
        assert.ok(seq.includes(sp.act + ':' + (sp.at - 1)), id + ' 放つ前のコマ（予備動作）');
      }
    }
  });
}

test('被弾：hitFlash が続けて立っても被弾モーションは 0.8 秒に 1 回。攻撃中（優先度が上）は割り込まない', () => {
  const W = world();
  const e = mk(W.b, 'goblin', { x: 400 });
  for (let i = 0; i < 60; i++) frame(W, 1 / 60);
  let starts = 0, prev = null;
  for (let i = 0; i < 60; i++) {
    frame(W, 1 / 60, () => { if (i % 6 === 0) e.hitFlash = 0.08; else e.hitFlash = Math.max(0, e.hitFlash - 1 / 60); });
    if (e.ma.act === 'hurt' && prev !== 'hurt') starts++;
    prev = e.ma.act;
  }
  assert.equal(starts, 2, '1 秒間に 10 回当たっても被弾モーションは 2 回');
  W.A.play(e.ma, 'attack', MON_PRIO.act, { at: 3, rel: true, kind: 'strike' });
  e.ma.hurtCd = 0;
  frame(W, 1 / 60, () => { e.hitFlash = 0.08; });
  assert.equal(e.ma.act, 'attack', '攻撃は被弾で途切れない（体が消えない）');
});

test('死亡・消滅：death の全コマ → despawn の全コマ → 終わり。逃走・瞬間移動は出現の逆再生で薄くなる', () => {
  for (const id of IDS) {
    const W = world();
    const T = W.A.table(id);
    const out = {}, seq = [];
    const len = corpseLength(T.acts, 'death');
    for (let t = 0; t < len + 0.1; t += 1 / 60) { const r = corpseFrame(T.acts, 'death', t, out); seq.push(r ? r.act + ':' + r.f : null); }
    const D = info(id, 'death').n, V = info(id, 'despawn').n;
    const want = [...[...Array(D).keys()].map((f) => 'death:' + f), ...[...Array(V).keys()].map((f) => 'despawn:' + f), null];
    assert.deepEqual([...new Set(seq)], want, id + ' 死亡 → 消滅（起き上がらない・繰り返さない）');
    const vs = [];
    let lastA = 2;
    for (let t = 0; t < corpseLength(T.acts, 'vanish') + 0.1; t += 1 / 60) {
      const r = corpseFrame(T.acts, 'vanish', t, out);
      if (!r) { vs.push(null); break; }
      vs.push(r.f); assert.ok(r.alpha <= lastA + 1e-9, id + ' 薄くなる一方'); lastA = r.alpha;
    }
    const n = info(id, 'spawn').n;
    assert.deepEqual([...new Set(vs)], [...[...Array(n).keys()].reverse(), null], id + ' 出現の逆再生');
  }
});

test('画面外の敵は 4 フレームに 1 回だけ進める（時間はためて進めるので遅れない）。開始コマは敵ごとにずれる', () => {
  const W = world();
  const es = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => mk(W.b, 'slime', { x: 500 + k * 40, phase: k * 1.3, t: 9 }));
  let steps = 0;
  const st = W.A.step.bind(W.A);
  W.A.step = (...a) => { steps++; return st(...a); };
  W.A.begin(W.b);
  for (let i = 0; i < 40; i++) { W.b.t += 1 / 60; W.A.begin(W.b); for (const e of es) W.A.update(e, false); }
  assert.ok(steps <= 8 + 8 * 10 + 8, '画面外は間引き：' + steps);
  for (const e of es) assert.ok(Math.abs(e.ma.acc) < 4 / 60 + 1e-9);
  assert.ok(new Set(es.map((e) => e.ma.ph.toFixed(3))).size >= 6, '待機の開始位置がばらける');
  // 種類ごとの動作表は 1 つ（素材を敵ごとに作らない）
  assert.equal(W.A.tab.size, 1);
});

test('素材の無い敵・ボスは今までどおりの描画（null）。表は素材がそろった種類だけ', () => {
  const W = world();
  assert.equal(W.A.update({ id: 99, boss: true, type: 'slime' }, true), null);
  assert.equal(W.A.update({ id: 98, type: 'x_none', def: {} }, true), null);
  const A2 = new MonsterAnimator(() => null);
  assert.equal(A2.table('slime'), null);
  assert.equal(A2.tab.size, 0, '素材が無い結果は覚えない（あとで読み込まれたら使える）');
});

test('プレイヤーが倒れたら、生きている敵はそれぞれ 1 回だけ勝ちほこる（taunt）', () => {
  const W = world();
  const e = mk(W.b, 'wolf', { x: 400 });
  for (let i = 0; i < 60; i++) frame(W, 1 / 60);
  W.b.player.dead = true;
  const acts = [];
  for (let i = 0; i < 180; i++) { frame(W, 1 / 60); acts.push(e.ma.act); }
  const taunt = MONSTER_MOTIONS.wolf.taunt;
  assert.equal(acts[0], taunt);
  const starts = acts.filter((a, i) => a === taunt && acts[i - 1] !== taunt).length;
  assert.equal(starts, 1);
});

// ---------------- 本物の戦闘エンジン（headless）と一緒に動かす ----------------
import { Battle } from '../../js/battle/engine.js';
import { STAGE_BY_ID } from '../../js/data/stages.js';
import { CHAR_BY_ID } from '../../js/data/characters.js';
import { computeStats } from '../../js/systems/stats.js';
import { freshState } from './helpers.mjs';

function realBattle() {
  const st = freshState();
  const b = new Battle({ stage: STAGE_BY_ID['1'], stats: computeStats(st, st.selectedChar), charDef: CHAR_BY_ID[st.selectedChar], seed: 11, headless: true });
  b.updateSpawner = () => {}; b.checkObjective = () => {};
  b.player.buffs.invuln = 1e9;
  const hold = () => { for (const w of b.weapons) { w.cdT = 1e9; w.tickT = 1e9; } };
  hold();
  return { b, A: new MonsterAnimator(info), hold };
}
/** sec 秒動かし、毎フレームの（エンジンの状態・動作・コマ）を記録 */
function runReal(W, e, sec, dt = 1 / 60) {
  const L = [];
  for (let i = 0; i < sec / dt; i++) {
    if (W.b.awaitingChoice) W.b.choose(0);
    W.hold();
    W.b.update(dt); W.b.drainEvents();
    W.A.begin(W.b);
    if (e.dead) { L.push({ dead: true }); break; }
    W.A.update(e, true);
    L.push({ st: e.state, act: e.ma.act, f: e.ma.f, t: W.b.t });
  }
  return L;
}

for (const fps of [60, 30]) {
  test(`本物のエンジン：突進（溜め → 突進 → 休み）。出現と同じフレームに溜めに入っても溜めの動作を出す（${fps}fps・通常と強敵）`, () => {
    for (const elite of [false, true]) {
      const W = realBattle();
      const p = W.b.player;
      const e = W.b.spawnEnemy('boar', p.x + 200, p.y, { elite });
      e.atk = 0; e.hp = e.maxHp = 1e9;
      const L = runReal(W, e, 7, 1 / fps);
      const S = MONSTER_MOTIONS.boar;
      const after = L.filter((r) => r.act !== 'spawn' && r.act !== 'hurt');
      const pct = (st, act) => { const a = after.filter((r) => r.st === st); return a.length ? a.filter((r) => r.act === act).length / a.length : 0; };
      assert.ok(after.some((r) => r.st === 'aim'), '溜めの場面がある');
      assert.ok(pct('aim', S.aim) >= 0.9, `溜め：${S.aim} ${pct('aim', S.aim)}`);
      assert.ok(pct('dash', 'run') >= 0.9, `突進：run ${pct('dash', 'run')}`);
      assert.ok(pct('rest', S.rest) >= 0.8, `休み：${S.rest} ${pct('rest', S.rest)}`);
      // 溜めの全コマ（予兆の線のあいだに最後のコマまで構える）
      const aimF = [...new Set(after.filter((r) => r.act === S.aim).map((r) => r.f))];
      assert.deepEqual(aimF.sort((a, c) => a - c), [...Array(info('boar', S.aim).n).keys()], '溜めの全コマ');
    }
  });

  test(`本物のエンジン：自爆虫は点滅のあいだ溜め、爆発で倒れる・呪術師は瞬間移動で消えて現れる（${fps}fps）`, () => {
    {
      const W = realBattle();
      const p = W.b.player;
      const e = W.b.spawnEnemy('bomber', p.x + 110, p.y, {});
      const L = runReal(W, e, 5, 1 / fps);
      const fuse = L.filter((r) => r.st === 'fuse');
      const sp = MONSTER_MOTIONS.bomber.fuse;
      assert.ok(fuse.length > 0, '点滅の場面がある');
      assert.ok(fuse.filter((r) => r.act === sp.act).length / fuse.length >= 0.9, '点滅中は ' + sp.act);
      assert.ok(L[L.length - 1].dead, '爆発して倒れる');
    }
    {
      const W = realBattle();
      const p = W.b.player;
      const e = W.b.spawnEnemy('caster', p.x + 150, p.y, {});
      e.hp = e.maxHp = 1e9;
      let vanish = 0, spawnAfter = 0;
      const L = [];
      for (let i = 0; i < 12 * fps; i++) {
        W.hold(); W.b.update(1 / fps); W.b.drainEvents(); W.A.begin(W.b); W.A.update(e, true);
        if (W.A.vanish.length) { vanish += W.A.vanish.length; W.A.vanish.length = 0; if (e.ma.act === 'spawn') spawnAfter++; }
        L.push(e.ma.act);
      }
      // 瞬間移動は乱数（35%）。12 秒なら起きないこともあるので、起きたときだけ確かめる
      assert.equal(spawnAfter, vanish, '消えたら、移った先で出現');
      assert.ok(L.includes(MONSTER_MOTIONS.caster.shot.act), '魔法陣の詠唱');
    }
  });
}

test('本物のエンジン：宝ゴブリンは走って逃げ、走る向きに顔を向ける（攻撃しない）', () => {
  const W = realBattle();
  const p = W.b.player;
  const e = W.b.spawnEnemy('goldgob', p.x + 160, p.y + 10, {});
  e.hp = e.maxHp = 1e9;
  const L = runReal(W, e, 4);
  const after = L.filter((r) => r.act !== 'spawn');
  assert.ok(after.length > 0 && after.filter((r) => r.act === 'run').length / after.length >= 0.9, '逃げるあいだは run');
  assert.ok(!after.some((r) => r.act === 'attack' || r.act === 'special'));
  // 右へ逃げている（プレイヤーは左）→ 右向き素材なので反転しない
  assert.ok(e.ma.vx > 0 && W.A.flipOf(e, e.ma) === false);
});
