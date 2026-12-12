// 神域討伐（巨大ボス 16 体）：提供プロファイルとの一致・素材・予兆の公平さ・予兆＝判定・形態・討伐・報酬・解放
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Battle } from '../../js/battle/engine.js';
import { STAGE_BY_ID, STAGES } from '../../js/data/stages.js';
import { CHAR_BY_ID } from '../../js/data/characters.js';
import { computeStats } from '../../js/systems/stats.js';
import { applyBattleResult, REWARD } from '../../js/systems/rewards.js';
import {
  GIANT_BOSSES, GIANT_IDS, GIANT_STAGES, GEO, PHASE2_AT, ENRAGE_AT, WINDUP_MIN, PULL_MAX, FREEZE_MAX,
  giantStageUnlocked, giantModeOpen,
} from '../../js/data/giantBosses.js';
import {
  attackGeo, escapeTime, warnTime, startAttack, skipGiantIntro, BASE_MOVE, PR, setAnim, GIANT_HIT_CAP,
} from '../../js/battle/giantAI.js';
import { resolveGiantAct, giantFrameIndex, HIT_FRAC } from '../../js/render/giantRender.js';
import { freshState } from './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PROFILE = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/_source/motion/giant16/boss_encounter_profiles.json'), 'utf8'));
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8')).entries;
const has = (id, act) => !!MANIFEST['ganim/' + id + '_' + act];

/** 巨大ボスのステージで戦闘を作り、前哨戦を飛ばしてボスを出す（登場演出も飛ばす）。主人公の武器は止める */
function giantBattle(id, o = {}) {
  const st = freshState({ maxStage: 20 });
  const stats = computeStats(st, st.selectedChar);
  const stage = GIANT_STAGES.find((s) => s.giantBoss === id);
  const b = new Battle({ stage, stats, charDef: CHAR_BY_ID[st.selectedChar], seed: o.seed || 99, headless: true });
  b.t = stage.objective.at;
  b.player.buffs.invuln = 1e9; // 準備の間は無敵（被弾を確かめるテストでは外す）
  const ev = [];
  const step = (n = 1, dt = 1 / 60) => {
    for (let i = 0; i < n; i++) {
      if (b.awaitingChoice) b.choose(0);
      if (b.chestOpen) b.closeChest();
      for (const w of b.weapons) { w.cdT = 1e9; w.tickT = 1e9; }
      for (const pr of b.projs) pr.dead = true;
      if (o.solo) { for (const m of b.enemies) if (!m.giant && !m.summonOf) m.dead = true; b.ebullets = b.ebullets.filter((x) => x.owner); }
      b.update(dt);
      for (const x of b.drainEvents()) ev.push(x);
    }
  };
  step(2);
  skipGiantIntro(b);
  step(80);
  const e = b.enemies.find((x) => x.giant && !x.dead);
  return { b, e, ev, step, st, stage };
}
const idle = (h) => { for (let i = 0; i < 900 && (h.e.g.act || h.e.g.state === 'trans' || h.e.g.state === 'enter' || h.e.g.queue.length); i++) h.step(1); };

// ------------------------------------------------------------
test('巨大ボスは 16 体・専用攻撃は 64 種（各 4 種）。ID は提供素材と同じ', () => {
  assert.equal(GIANT_IDS.length, 16);
  assert.deepEqual(GIANT_IDS, PROFILE.bosses.map((p) => p.boss_id));
  let n = 0;
  const ids = new Set();
  for (const id of GIANT_IDS) { assert.equal(GIANT_BOSSES[id].attacks.length, 4, id); for (const a of GIANT_BOSSES[id].attacks) { ids.add(a.id); n++; } }
  assert.equal(n, 64);
  assert.equal(ids.size, 64, '攻撃 ID の重複');
});

test('専用攻撃 64 種：名前・形・大きさ・動作・予兆・持続・硬直・クールダウン・倍率・解放形態がプロファイルどおり', () => {
  for (const P of PROFILE.bosses) {
    const d = GIANT_BOSSES[P.boss_id];
    assert.equal(d.name, P.name);
    assert.equal(d.phase2.name, P.phase2.name);
    assert.equal(d.phase2.effect, P.phase2.effect);
    assert.equal(d.intro, P.intro);
    assert.equal(d.defeat, P.defeat);
    assert.equal(P.phase2.hp_ratio, PHASE2_AT);
    assert.equal(P.enrage.hp_ratio, ENRAGE_AT);
    assert.equal(P.enrage.windup_min_ms / 1000, WINDUP_MIN);
    P.attacks.forEach((pa, i) => {
      const a = d.attacks[i], tag = P.boss_id + ' ' + pa.name;
      assert.equal(a.name, pa.name, tag);
      assert.equal(a.shape, pa.shape, tag);
      assert.deepEqual(a.geo, pa.geometry_world_units_initial, tag);
      assert.equal(a.motion, pa.motion, tag);
      assert.equal(Math.round(a.windup * 1000), pa.windup_ms, tag);
      if (a.shape !== 'projectile') assert.equal(Math.round(a.active * 1000), pa.active_ms, tag); // 弾は飛ぶ時間（0.8 秒）を持続にする
      assert.equal(Math.round(a.recovery * 1000), pa.recovery_ms, tag);
      assert.equal(Math.round(a.cd * 1000), pa.cooldown_ms, tag);
      assert.equal(a.dmg, pa.damage_multiplier, tag);
      assert.equal(a.phase || 1, pa.phase_min, tag);
    });
  }
});

test('動作の素材：攻撃の動作は素材にあるか、代わりの動作で表示できる。コマ数は motion.json と一致', () => {
  for (const id of GIANT_IDS) {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/battle/boss_animations', id + '.motion.json'), 'utf8'));
    let total = 0;
    for (const [act, A] of Object.entries(j.actions)) {
      const e = MANIFEST['ganim/' + id + '_' + act];
      assert.ok(e, id + '_' + act + ' が manifest に無い');
      assert.equal(e.frames, A.frame_count, id + '_' + act);
      assert.equal(e.w, A.frame_count * A.frame_width);
      assert.equal(e.ms, A.preview_frame_ms);
      total += e.frames;
    }
    assert.equal(total, j.frame_total, id + ' frame_total');
    for (const need of ['idle', 'move', 'death']) assert.ok(resolveGiantAct(id, need, has), id + ' ' + need);
    for (const a of GIANT_BOSSES[id].attacks) assert.ok(resolveGiantAct(id, a.motion, has), id + ' ' + a.motion);
    for (const act of ['spawn', 'despawn', 'hurt', 'stagger', 'recover', 'run', 'enrage', 'roar']) assert.ok(resolveGiantAct(id, act, has), id + ' ' + act);
  }
  // 240 シート。コマは提供の 2,244 から、堕天使 attack の半身だけのコマ 1 つを除いた 2,243（tools/clean-boss-sheets.py recut）
  const keys = Object.keys(MANIFEST).filter((k) => k.startsWith('ganim/'));
  assert.equal(keys.length, 240);
  assert.equal(keys.reduce((s, k) => s + MANIFEST[k].frames, 0), 2243);
});

test('コマ送り：判定の瞬間に「当たるコマ」、全コマが順番に出る、繰り返しの動作は回る', () => {
  for (const n of [6, 8, 10, 12, 16]) {
    const ga = { act: 'attack', start: 10, dur: 2.2, hit: 1.4, loop: false };
    assert.equal(giantFrameIndex(n, 100, ga, 10 + 1.4), Math.floor(HIT_FRAC * n));
    // 判定が 1 フレーム（30fps）前後しても当たるコマのまま
    assert.equal(giantFrameIndex(n, 100, ga, 10 + 1.4 - 1 / 30), Math.floor(HIT_FRAC * n));
    assert.equal(giantFrameIndex(n, 100, ga, 10 + 1.4 + 1 / 30), Math.floor(HIT_FRAC * n));
    const seen = new Set();
    let prev = -1;
    for (let t = 10; t <= 12.25; t += 1 / 60) { const f = giantFrameIndex(n, 100, ga, t); assert.ok(f >= prev); prev = f; seen.add(f); }
    assert.equal(seen.size, n);
    const loop = { act: 'idle', start: 0, dur: 1, hit: 0, loop: true };
    assert.equal(giantFrameIndex(n, 100, loop, n * 0.1 + 0.05), 0);
  }
});

test('予兆の公平さ：64 種すべて・すべての形態で、予兆の時間内に歩いて範囲の外へ出られる', () => {
  for (const id of GIANT_IDS) {
    for (const a of GIANT_BOSSES[id].attacks) {
      for (const [phase, pi] of [[1, 0], [2, 1], [2, 2]]) {
        if ((a.phase || 1) > phase) continue;
        const G = attackGeo(a, phase);
        const esc = escapeTime(a.shape, G, a.at, GIANT_BOSSES[id].r);
        const w = warnTime(a.windup, pi, esc);
        assert.ok(w >= WINDUP_MIN - 1e-9, `${id} ${a.id} 予兆 ${w}`);
        assert.ok(w >= esc, `${a.id} phase${phase}/${pi}：予兆 ${w.toFixed(2)} < 脱出 ${esc.toFixed(2)}`);
      }
    }
  }
  assert.ok(PULL_MAX < BASE_MOVE * 0.5, '引き寄せは移動速度の半分未満');
  assert.ok(FREEZE_MAX <= 0.6);
});

test('予兆＝判定：範囲の縁のすぐ内側は当たり、すぐ外側は当たらない（円・ドーナツ・扇・直線）', () => {
  const h = giantBattle('fire_dragon', { solo: true });
  const { b } = h;
  const p = b.player;
  const shapes = [
    { shape: 'circle', x: 0, y: 0, r: 120 },
    { shape: 'ring', x: 0, y: 0, r1: 100, r2: 220 },
    { shape: 'cone', x: 0, y: 0, r: 180, ang: 0.4, half: 0.6 },
    { shape: 'rect', x: 0, y: 0, len: 300, w: 80, ang: -0.7 },
  ];
  const probe = (s) => { // 縁の点と外向きの向き
    if (s.shape === 'circle') return [[s.r, 0, 1, 0]];
    if (s.shape === 'ring') return [[s.r2, 0, 1, 0], [s.r1, 0, -1, 0]];
    if (s.shape === 'cone') return [[Math.cos(s.ang) * s.r, Math.sin(s.ang) * s.r, Math.cos(s.ang), Math.sin(s.ang)]];
    const c = Math.cos(s.ang), sn = Math.sin(s.ang);
    return [[c * 150 - sn * s.w / 2, sn * 150 + c * s.w / 2, -sn, c]];
  };
  for (const s of shapes) {
    for (const [ex, ey, nx, ny] of probe(s)) {
      // 中心が縁の外 (p.r - 4) - 3 → 体が 4px より深く入っている → 当たる。(p.r - 4) + 3 → 当たらない
      for (const [k, want] of [[(p.r - 4) - 3, true], [(p.r - 4) + 3, false]]) {
        const x = 1000 + ex + nx * k, y = 1000 + ey + ny * k;
        const hit = b.inTelegraph(Object.assign({}, s, { x: 1000, y: 1000 }), x, y, p.r - 4);
        assert.equal(hit, want, s.shape + ' k=' + k);
      }
    }
  }
  // 実際の攻撃：予兆の中にいると被弾、外にいると被弾しない
  idle(h);
  const e = h.e;
  for (const inside of [true, false]) {
    idle(h);
    p.iframes = 0; p.hp = p.maxHp; p.buffs = {}; p.shield = false;
    const a = GIANT_BOSSES.fire_dragon.attacks.find((x) => x.id === 'fd_claw');
    p.x = e.x + 60; p.y = e.y;
    const act = startAttack(b, e, a);
    const tg = act.tgs[0];
    assert.equal(tg.shape, 'cone');
    // 予兆が固まったあと、縁の内側 / 外側に立つ
    const d = inside ? tg.r - 20 : tg.r + p.r + 6;
    p.x = tg.x + Math.cos(tg.ang) * d; p.y = tg.y + Math.sin(tg.ang) * d;
    const hp0 = p.hp;
    for (let i = 0; i < 200 && e.g.act; i++) { p.x = tg.x + Math.cos(tg.ang) * d; p.y = tg.y + Math.sin(tg.ang) * d; h.step(1); }
    assert.equal(p.hp < hp0, inside, inside ? '範囲の中で当たらない' : '範囲の外で当たった');
    p.buffs.invuln = 1e9;
  }
});

test('1 発の上限：巨大ボスの攻撃は満タンから 1 発では倒されない（既存の敵のダメージは従来どおり）', () => {
  const h = giantBattle('cosmic_lord', { solo: true });
  const { b, e } = h;
  const p = b.player;
  idle(h);
  e.atk = 1e12; // 防御を無視しても即死する強さ
  p.buffs = {}; p.shield = false; p.iframes = 0; p.hp = p.maxHp;
  const a = GIANT_BOSSES.cosmic_lord.attacks.find((x) => x.ult) || GIANT_BOSSES.cosmic_lord.attacks[0];
  const act = startAttack(b, e, a);
  let hit = 0;
  for (let i = 0; i < 900 && e.g.act; i++) {
    // 主人公は予兆（弾の通り道を含む）の上に立ち続ける
    const tg = act.tgs.find((t) => t.t >= 0 && !t.fired) || act.tgs[act.tgs.length - 1];
    if (tg && tg.shape !== 'path') { p.x = tg.x + (tg.shape === 'ring' ? (tg.r1 + tg.r2) / 2 : 0); p.y = tg.y; }
    const hp0 = p.hp;
    h.step(1);
    if (p.hp < hp0) { hit++; assert.ok(hp0 - p.hp <= p.maxHp * GIANT_HIT_CAP + 1e-6, '1 発で ' + ((hp0 - p.hp) / p.maxHp).toFixed(2)); }
    p.hp = p.maxHp; p.iframes = Math.min(p.iframes, 0.6);
  }
  assert.ok(hit > 0, '一度も当たらなかった');
  assert.equal(p.dead, false);
  // 既存の敵（上限なし）は従来どおりの計算
  const K = 25 * b.atkMulF, want = 30 * (1 - b.st.armor) * (K / (K + b.defF));
  p.iframes = 0; p.dashT = 0; p.hp = p.maxHp;
  b.hurtPlayer(30);
  assert.ok(Math.abs((p.maxHp - p.hp) - want) < 1e-9);
});

test('64 種すべてを実行できる：第一形態・第二形態・怒りで予兆か弾か召喚が出て、攻撃が終わる', () => {
  for (const id of GIANT_IDS) {
    const h = giantBattle(id, { seed: 5 });
    const { b, e } = h;
    b.player.buffs.invuln = 1e9;
    const run = (phase) => {
      for (const a of GIANT_BOSSES[id].attacks) {
        if ((a.phase || 1) > e.g.phase) continue;
        idle(h);
        const n0 = { tel: 0, bul: 0, sum: 0 };
        startAttack(b, e, a);
        for (let i = 0; i < 1200 && e.g.act; i++) {
          n0.tel = Math.max(n0.tel, b.telegraphs.filter((t) => t.owner === e.id && t.dmg > 0).length);
          n0.bul = Math.max(n0.bul, b.ebullets.filter((x) => x.owner === e.id).length);
          n0.sum = Math.max(n0.sum, e.g.summons.length);
          h.step(1);
        }
        assert.ok(!e.g.act, `${id} ${a.id}（${phase}）が終わらない`);
        assert.ok(n0.tel + n0.bul + n0.sum > 0, `${id} ${a.id}（${phase}）で何も出ない`);
      }
    };
    run('第一形態');
    e.hp = e.maxHp * 0.45; h.step(2); idle(h); assert.equal(e.g.phase, 2, id);
    run('第二形態');
    e.hp = e.maxHp * 0.15; h.step(2); idle(h); assert.ok(e.g.enraged, id);
    run('怒り');
  }
});

test('形態変化：第二形態・怒りは 1 回ずつ。切り替えの間は予兆・弾が消え、主人公は無敵', () => {
  const h = giantBattle('void_god');
  const { b, e, ev } = h;
  b.player.buffs.invuln = 1e9;
  idle(h);
  e.hp = e.maxHp * 0.49;
  let sawTrans = false;
  for (let i = 0; i < 300; i++) {
    h.step(1);
    if (e.g.state === 'trans') {
      sawTrans = true;
      assert.equal(b.telegraphs.filter((t) => t.owner === e.id && t.t >= 0).length, 0);
      assert.equal(b.ebullets.filter((x) => x.owner === e.id).length, 0);
      assert.ok(b.player.iframes > 0);
    }
  }
  assert.ok(sawTrans);
  e.hp = e.maxHp * 0.4; h.step(120);
  e.hp = e.maxHp * 0.19; h.step(240);
  e.hp = e.maxHp * 0.6; h.step(60); e.hp = e.maxHp * 0.1; h.step(240); // 回復してから下がっても繰り返さない
  assert.equal(ev.filter((x) => x.type === 'giantPhase').length, 1);
  assert.equal(ev.filter((x) => x.type === 'giantEnrage').length, 1);
  assert.equal(e.g.phase, 2);
  assert.ok(e.g.enraged);
});

test('出現：巨大ボスは WARNING（giantWarning）から出る。通常ボスの WARNING は出ない', () => {
  const st = freshState({ maxStage: 20 });
  const stage = GIANT_STAGES[0];
  const b = new Battle({ stage, stats: computeStats(st, st.selectedChar), charDef: CHAR_BY_ID[st.selectedChar], seed: 3, headless: true });
  const ev = [];
  b.player.buffs.invuln = 1e9;
  for (let i = 0; i < (stage.objective.at + 8) * 30; i++) { if (b.awaitingChoice) b.choose(0); if (b.chestOpen) b.closeChest(); b.update(1 / 30); ev.push(...b.drainEvents()); }
  assert.equal(ev.filter((x) => x.type === 'bossWarning').length, 0);
  assert.equal(ev.filter((x) => x.type === 'giantWarning').length, 1);
  assert.equal(ev.filter((x) => x.type === 'giantSpawn').length, 1);
  const iw = ev.findIndex((x) => x.type === 'giantWarning'), is = ev.findIndex((x) => x.type === 'giantSpawn');
  assert.ok(iw < is);
  assert.ok(b.enemies.some((x) => x.giant && !x.dead));
});

test('討伐：攻撃・召喚が止まり、報酬は 1 回だけ。通常ステージの進行は変わらない。再討伐は再討伐の報酬', () => {
  const h = giantBattle('undead_king');
  const { b, e, ev, st } = h;
  b.player.buffs.invuln = 1e9;
  idle(h);
  e.hp = e.maxHp * 0.4; idle(h);
  startAttack(b, e, GIANT_BOSSES.undead_king.attacks.find((a) => a.id === 'uk_summon'));
  h.step(150);
  assert.ok(e.g.summons.length > 0, '召喚されていない');
  startAttack(b, e, GIANT_BOSSES.undead_king.attacks.find((a) => a.id === 'uk_bolts'));
  h.step(20);
  e.hp = 0; b.killEnemy(e); b.killEnemy(e);
  for (let i = 0; i < 600 && !b.over; i++) {
    h.step(1);
    assert.equal(b.telegraphs.filter((t) => t.owner === e.id).length, 0);
    assert.equal(b.ebullets.filter((x) => x.owner === e.id).length, 0);
    assert.equal(b.enemies.filter((m) => !m.dead && m.summonOf === e.id).length, 0);
  }
  assert.ok(b.over);
  assert.equal(ev.filter((x) => x.type === 'giantDefeat').length, 1);
  const sum = b.result;
  assert.ok(sum.cleared);
  assert.equal(sum.giantKilled, 'undead_king');
  const maxBefore = st.progress.maxStage = 12;
  const lastBefore = st.progress.lastStage;
  const d0 = st.currencies.diamond;
  const r1 = applyBattleResult(st, sum);
  assert.ok(r1.ok);
  assert.ok(r1.giant && r1.giant.first);
  assert.ok(r1.lines.some((l) => l.diamond === REWARD.giantFirstKill));
  assert.equal(r1.rare.length, 1);
  assert.ok(st.currencies.diamond >= d0 + REWARD.giantFirstKill);
  assert.equal(st.progress.maxStage, maxBefore);
  assert.equal(st.progress.lastStage, lastBefore);
  assert.equal(st.codex.bosses.undead_king, 1);
  assert.ok(st.progress.cleared[h.stage.id]);
  const r2 = applyBattleResult(st, sum);
  assert.ok(r2.duplicate);
  assert.equal(st.codex.bosses.undead_king, 1);
  // 2 回目の討伐
  const h2 = giantBattle('undead_king', { seed: 8 });
  h2.b.player.buffs.invuln = 1e9;
  h2.e.hp = 0; h2.b.killEnemy(h2.e);
  for (let i = 0; i < 600 && !h2.b.over; i++) h2.step(1);
  const r3 = applyBattleResult(st, h2.b.result);
  assert.ok(r3.ok && r3.giant && !r3.giant.first);
  assert.ok(r3.lines.some((l) => l.diamond === REWARD.giantRepeat));
  assert.equal(r3.rare.length, 0);
  assert.equal(st.codex.bosses.undead_king, 2);
});

test('同じ攻撃を続けて出さない・攻撃の後には間がある（長い戦闘の AI）', () => {
  for (const id of ['hydra', 'time_lord', 'cosmic_lord']) {
    const h = giantBattle(id, { seed: 11 });
    const { b, e } = h;
    b.player.buffs.invuln = 1e9;
    e.hp = e.maxHp * 0.45;
    const seq = [];
    let last = null, endT = -1, minGap = 9;
    for (let i = 0; i < 60 * 90; i++) {
      // 主人公はボスの周りをゆっくり回る（距離 120〜330 を行き来する）
      const an = i / 240, dd = 225 + Math.sin(i / 400) * 105;
      b.player.x = e.x + Math.cos(an) * dd; b.player.y = e.y + Math.sin(an) * dd;
      h.step(1);
      const a = e.g.act;
      if (a && a !== last) { if (endT >= 0) minGap = Math.min(minGap, b.t - endT); seq.push(a.a.id); last = a; }
      if (!a && last && endT < 0) endT = b.t;
      if (a) endT = -1;
    }
    assert.ok(seq.length >= 8, id + ' 攻撃回数 ' + seq.length);
    for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1], id + ' 同じ攻撃が連続：' + seq.join(','));
    assert.ok(new Set(seq).size >= 4, id + ' 使う攻撃が偏る：' + seq.join(','));
    assert.ok(minGap >= 0.3, id + ' 攻撃の間 ' + minGap);
  }
});

test('ブレイク：短時間に大ダメージでよろめき、被ダメージ増加。終わると一定時間たまらない', () => {
  const h = giantBattle('ancient_golem');
  const { b, e, ev } = h;
  b.player.buffs.invuln = 1e9;
  idle(h);
  for (let i = 0; i < 20 && e.g.state !== 'break'; i++) b.hit(e, e.maxHp * 0.01, false, 0, 0);
  assert.equal(e.g.state, 'break');
  h.step(2);
  assert.ok(e.dmgTakenMul > 1);
  h.step(60 * 4);
  assert.notEqual(e.g.state, 'break');
  assert.ok(e.g.brkLock > 0);
  assert.equal(ev.filter((x) => x.type === 'giantBreak' && x.on).length, 1);
});

test('解放：ステージ 5 クリアで神域討伐。1 体ずつ順番に（前の巨大ボスの討伐が必要）', () => {
  const st = freshState({ maxStage: 4 });
  assert.equal(giantModeOpen(st), false);
  assert.equal(giantStageUnlocked(st, GIANT_STAGES[0]), false);
  st.progress.maxStage = 5;
  assert.equal(giantModeOpen(st), true);
  assert.equal(giantStageUnlocked(st, GIANT_STAGES[0]), true);
  assert.equal(giantStageUnlocked(st, GIANT_STAGES[1]), false);
  st.progress.cleared.g1 = { clears: 1 };
  st.progress.maxStage = 20;
  assert.equal(giantStageUnlocked(st, GIANT_STAGES[1]), true);
  // 通常ステージの一覧・番号は変わらない
  assert.equal(STAGES.length, 20);
  for (const s of GIANT_STAGES) { assert.equal(STAGE_BY_ID[s.id], s); assert.ok(!STAGES.includes(s)); }
});

test('既存の通常ボス・隠しボス・強敵は巨大ボスの処理を通らない', () => {
  const st = freshState({ maxStage: 20 });
  for (const s of STAGES.filter((x) => x.objective.type === 'boss')) {
    const b = new Battle({ stage: s, stats: computeStats(st, st.selectedChar), charDef: CHAR_BY_ID[st.selectedChar], seed: 1, headless: true });
    b.player.buffs.invuln = 1e9;
    b.t = s.objective.at - 0.5;
    for (let i = 0; i < 300; i++) { if (b.awaitingChoice) b.choose(0); if (b.chestOpen) b.closeChest(); b.update(1 / 60); b.drainEvents(); }
    assert.ok(b.boss, s.id + ' のボスが出ない');
    assert.ok(!b.boss.giant, s.id);
    assert.ok(!b.gw || !b.gw.boss, s.id);
  }
});
void GEO; void PR; void setAnim;
