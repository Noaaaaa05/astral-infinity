// 強敵討伐（強敵モンスター 16 体）：提供プロファイルとの一致・素材・予兆の公平さ・予兆＝判定・形態・討伐・報酬・解放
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
import { GIANT_IDS, GIANT_STAGES } from '../../js/data/giantBosses.js';
import {
  ELITE_MONSTERS, ELITE_IDS, ELITE_STAGES, ELITE_BY_ART, ELITE_PHASE2_AT, ELITE_ENRAGE_AT, ELITE_WINDUP_MIN, ELITE_HIT_CAP,
  eliteStageUnlocked, eliteModeOpen,
} from '../../js/data/eliteMonsters.js';
import { eliteGeo, escapeOf, eliteWarn, startAttack, skipEliteIntro } from '../../js/battle/eliteAI.js';
import { BASE_MOVE, PR } from '../../js/battle/giantAI.js';
import { resolveEliteAct, eliteFrameIndex } from '../../js/render/eliteRender.js';
import { HIT_FRAC } from '../../js/render/giantRender.js';
import { freshState } from './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PROFILE = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/_source/motion/elite16/elite_encounter_profiles.json'), 'utf8'));
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8')).entries;
const has = (art, act) => !!MANIFEST['eanim/' + art + '_' + act];
/** プロファイルの形（日本語）→ ゲームでの形 */
const SHAPE = { 扇形: ['cone'], 円形: ['circle'], 十字: ['cross'], 直線: ['line'], 複数円: ['multi'], 円弧: ['arc'], 扇形弾: ['fan'], 直線弾: ['shot'] };

/** 強敵のステージで戦闘を作り、前哨戦を飛ばして強敵を出す（登場演出も飛ばす）。主人公の武器は止める */
function eliteBattle(id, o = {}) {
  const st = freshState({ maxStage: 20 });
  const stats = computeStats(st, st.selectedChar);
  const stage = ELITE_STAGES.find((s) => s.eliteBoss === id);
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
      if (o.solo) { for (const m of b.enemies) if (!m.eliteMon && !m.summonOf) m.dead = true; b.ebullets = b.ebullets.filter((x) => x.owner); }
      b.update(dt);
      for (const x of b.drainEvents()) ev.push(x);
    }
  };
  step(2);
  skipEliteIntro(b);
  step(80);
  const e = b.enemies.find((x) => x.eliteMon && !x.dead);
  return { b, e, ev, step, st, stage };
}
const idle = (h) => { for (let i = 0; i < 900 && (h.e.em.act || h.e.em.state === 'trans' || h.e.em.state === 'enter' || h.e.em.state === 'tele' || h.e.em.state === 'guard' || h.e.em.state === 'stagger'); i++) h.step(1); };

// ------------------------------------------------------------
test('強敵モンスターは 16 体・専用攻撃は 48 種（各 3 種）。素材 ID はプロファイルどおり。巨大ボスとは別の表', () => {
  assert.equal(ELITE_IDS.length, 16);
  assert.deepEqual(ELITE_IDS.map((id) => ELITE_MONSTERS[id].art), PROFILE.map((p) => p.asset_id));
  for (const id of ELITE_IDS) { assert.ok(id.startsWith('em_')); assert.equal(ELITE_BY_ART[ELITE_MONSTERS[id].art], id); assert.ok(!GIANT_IDS.includes(id)); }
  const ids = new Set();
  let n = 0;
  for (const id of ELITE_IDS) { assert.equal(ELITE_MONSTERS[id].attacks.length, 3, id); for (const a of ELITE_MONSTERS[id].attacks) { ids.add(a.id); n++; } }
  assert.equal(n, 48);
  assert.equal(ids.size, 48, '攻撃 ID の重複');
});

test('専用攻撃 48 種：名前・形・動作・予兆・硬直がプロファイルどおり。形態の境目もプロファイルの値', () => {
  for (const P of PROFILE) {
    const id = ELITE_BY_ART[P.asset_id], d = ELITE_MONSTERS[id];
    assert.equal(d.name, P.name);
    assert.equal(d.no, P.number);
    assert.equal(P.phase2.hp_ratio, ELITE_PHASE2_AT);
    assert.equal(P.enrage.hp_ratio, ELITE_ENRAGE_AT);
    assert.ok(P.phase2.once && P.enrage.once);
    P.attacks.forEach((pa, i) => {
      const a = d.attacks[i], tag = P.asset_id + ' ' + pa.name;
      assert.equal(a.name, pa.name, tag);
      assert.equal(a.prof, pa.shape, tag);
      assert.ok(SHAPE[pa.shape].includes(a.kind), tag + ' 形 ' + a.kind);
      assert.equal(a.motion, pa.animation, tag);
      assert.equal(a.warnMs, pa.warning_ms, tag);
      assert.equal(a.recMs, pa.recovery_ms, tag);
      assert.equal(Math.round(a.windup * 1000), pa.warning_ms, tag);
      assert.equal(Math.round(a.recovery * 1000), pa.recovery_ms, tag);
    });
  }
});

test('動作の素材：197 シート・1,388 コマ。コマ数は motion.json と一致。どの動作も素材か代わりの動作で表示できる', () => {
  let sheets = 0, frames = 0;
  for (const id of ELITE_IDS) {
    const art = ELITE_MONSTERS[id].art;
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/battle/elite_animations', art + '.motion.json'), 'utf8'));
    let total = 0;
    for (const [act, A] of Object.entries(j.actions)) {
      const e = MANIFEST['eanim/' + art + '_' + act];
      assert.ok(e, art + '_' + act + ' が manifest に無い');
      assert.equal(e.frames, A.frame_count, art + '_' + act);
      assert.equal(e.w, A.frame_count * A.frame_width);
      assert.equal(e.fw, 160); assert.equal(e.fh, 160);
      assert.equal(e.ms, A.preview_frame_ms);
      assert.equal(!!e.loop, !!A.loop);
      total += e.frames; sheets++;
    }
    assert.equal(total, j.frame_total, art + ' frame_total');
    frames += total;
    // 必要な動作（待機・移動・走り・攻撃・コンボ・特殊・遠距離・魔法・溜め・被弾・防御・ダウン・登場・第二形態・怒り・死亡・消滅）
    for (const need of ['idle', 'move', 'run', 'attack', 'combo', 'special', 'projectile', 'cast', 'telegraph', 'hurt', 'guard', 'down', 'spawn', 'phase2', 'enrage', 'death', 'despawn', 'recover', 'teleport', 'ultimate', 'slam']) {
      assert.ok(resolveEliteAct(art, need, has), art + ' ' + need);
    }
    for (const a of ELITE_MONSTERS[id].attacks) assert.ok(has(art, resolveEliteAct(art, a.motion, has)), art + ' ' + a.motion);
    // 出現・死亡は代わりの動作でも idle にならない（専用の動作がある）
    assert.notEqual(resolveEliteAct(art, 'spawn', has), 'idle', art + ' spawn');
    assert.notEqual(resolveEliteAct(art, 'death', has), 'idle', art + ' death');
  }
  assert.equal(sheets, 197);
  assert.equal(frames, 1388);
  assert.equal(Object.keys(MANIFEST).filter((k) => k.startsWith('eanim/')).length, 197);
});

test('コマ送り：判定の瞬間に「当たるコマ」、全コマが順番に出る、繰り返しの動作は回る', () => {
  for (const n of [4, 6, 8, 10, 11]) {
    for (const hf of [0, 0.4, 0.7]) {
      const ea = { act: 'attack', start: 10, dur: 1.6, hit: 1.0, hf, loop: false };
      const want = Math.min(n - 1, Math.floor((hf || HIT_FRAC) * n));
      assert.equal(eliteFrameIndex(n, 100, ea, 10 + 1.0), want, n + ' ' + hf);
      assert.equal(eliteFrameIndex(n, 100, ea, 10 + 1.0 - 1 / 30 * 0.4), want);
      const seen = new Set();
      let prev = -1;
      for (let t = 10; t <= 11.65; t += 1 / 60) { const f = eliteFrameIndex(n, 100, ea, t); assert.ok(f >= prev); prev = f; seen.add(f); }
      assert.equal(seen.size, n, n + ' ' + hf);
    }
    const loop = { act: 'idle', start: 0, dur: 1, hit: 0, loop: true };
    assert.equal(eliteFrameIndex(n, 100, loop, n * 0.1 + 0.05), 0);
  }
});

test('予兆の公平さ：48 種すべて・すべての形態で、予兆の時間内に歩いて範囲の外へ出られる。形態で予兆は短くならない', () => {
  for (const id of ELITE_IDS) {
    for (const a of ELITE_MONSTERS[id].attacks) {
      const w1 = eliteWarn(a.windup, escapeOf(a.kind, eliteGeo(a, 1, false)));
      for (const [phase, enr] of [[1, false], [2, false], [2, true]]) {
        const G = eliteGeo(a, phase, enr);
        const esc = escapeOf(a.kind, G);
        const w = eliteWarn(a.windup, esc);
        assert.ok(w >= ELITE_WINDUP_MIN - 1e-9, `${id} ${a.id} 予兆 ${w}`);
        assert.ok(w >= esc * 1.1, `${a.id} ${phase}/${enr}：予兆 ${w.toFixed(2)} < 脱出 ${esc.toFixed(2)}`);
        assert.ok(w >= w1 - 1e-9, `${a.id} 形態で予兆が短くなった`);
        assert.ok(Math.abs(w - a.windup) < 1e-9, `${a.id} ${phase}/${enr}：予兆 ${w.toFixed(3)} がプロファイル ${a.windup} と違う`);
      }
    }
  }
  // 逃げる時間の計算（歩く速さ BASE_MOVE、体の半径 PR）
  assert.ok(Math.abs(escapeOf('circle', { r: 100 }) - (100 + PR) / BASE_MOVE) < 1e-9);
  assert.ok(Math.abs(escapeOf('line', { len: 300, w: 60 }) - (30 + PR) / BASE_MOVE) < 1e-9);
});

test('予兆＝判定：範囲の縁のすぐ内側は当たり、すぐ外側は当たらない（十字を含むすべての形）', () => {
  const h = eliteBattle('em_dark_knight', { solo: true });
  const { b } = h;
  const p = b.player;
  const shapes = [
    { shape: 'circle', x: 0, y: 0, r: 120 },
    { shape: 'ring', x: 0, y: 0, r1: 98, r2: 176 },
    { shape: 'cone', x: 0, y: 0, r: 140, ang: 0.4, half: 50 * Math.PI / 180 },
    { shape: 'rect', x: 0, y: 0, len: 340, w: 54, ang: -0.7 },
    { shape: 'cross', x: 0, y: 0, len: 300, w: 56, ang: 0.3 },
  ];
  const probe = (s) => { // 縁の点と外向きの向き
    if (s.shape === 'circle') return [[s.r, 0, 1, 0]];
    if (s.shape === 'ring') return [[s.r2, 0, 1, 0], [s.r1, 0, -1, 0]];
    if (s.shape === 'cone') return [[Math.cos(s.ang) * s.r, Math.sin(s.ang) * s.r, Math.cos(s.ang), Math.sin(s.ang)]];
    const c = Math.cos(s.ang), sn = Math.sin(s.ang);
    if (s.shape === 'cross') { // 腕の横の縁（4 本とも）と腕の先
      const out = [];
      for (let k = 0; k < 4; k++) {
        const an = s.ang + k * Math.PI / 2, ca = Math.cos(an), sa = Math.sin(an);
        out.push([ca * 150 - sa * s.w / 2, sa * 150 + ca * s.w / 2, -sa, ca]);
        out.push([ca * s.len, sa * s.len, ca, sa]);
      }
      return out;
    }
    return [[c * 150 - sn * s.w / 2, sn * 150 + c * s.w / 2, -sn, c]];
  };
  for (const s of shapes) {
    for (const [ex, ey, nx, ny] of probe(s)) {
      for (const [k, want] of [[(p.r - 4) - 3, true], [(p.r - 4) + 3, false]]) {
        const x = 1000 + ex + nx * k, y = 1000 + ey + ny * k;
        const hit = b.inTelegraph(Object.assign({}, s, { x: 1000, y: 1000 }), x, y, p.r - 4);
        assert.equal(hit, want, s.shape + ' k=' + k);
      }
    }
  }
  // 十字の腕のあいだ（斜め）は当たらない
  assert.equal(b.inTelegraph({ shape: 'cross', x: 0, y: 0, len: 300, w: 56, ang: 0 }, 120, 120, 10), false);
  // 実際の攻撃：予兆の中にいると被弾、外にいると被弾しない
  const e = h.e;
  for (const inside of [true, false]) {
    idle(h);
    p.iframes = 0; p.hp = p.maxHp; p.buffs = {}; p.shield = false;
    const a = ELITE_MONSTERS.em_dark_knight.attacks.find((x) => x.id === 'dk_slash');
    p.x = e.x + 60; p.y = e.y;
    const act = startAttack(b, e, a);
    const tg = act.tgs[0];
    assert.equal(tg.shape, 'cone');
    const d = inside ? tg.r - 20 : tg.r + p.r + 6;
    const hp0 = p.hp;
    for (let i = 0; i < 200 && e.em.act; i++) { p.x = tg.x + Math.cos(tg.ang) * d; p.y = tg.y + Math.sin(tg.ang) * d; h.step(1); }
    assert.equal(p.hp < hp0, inside, inside ? '範囲の中で当たらない' : '範囲の外で当たった');
    // 予兆の間（判定の前）は当たらない
    p.buffs.invuln = 1e9;
  }
});

test('予兆の間は当たらない：予兆の上に立ち続けても、判定の瞬間より前には HP が減らない', () => {
  for (const id of ['em_minotaur', 'em_lich', 'em_purple_dragon']) {
    const h = eliteBattle(id, { solo: true });
    const { b, e } = h;
    const p = b.player;
    idle(h);
    p.buffs = {}; p.shield = false; p.iframes = 0; p.hp = p.maxHp;
    for (const a of ELITE_MONSTERS[id].attacks) {
      idle(h);
      p.buffs = {}; p.iframes = 0; p.hp = p.maxHp;
      const act = startAttack(b, e, a);
      const first = Math.min(...act.ev.filter((v) => v.hit).map((v) => v.t), act.hitT);
      for (let i = 0; i < 200 && act.t < first - 0.03; i++) {
        const tg = act.tgs[0];
        // 予兆の中で、強敵の体には触れない位置（体当たりは予兆の攻撃とは別）
        if (tg && tg.shape !== 'path') {
          const ang = tg.ang || 0;
          const k = tg.shape === 'circle' ? tg.r * 0.6 : tg.shape === 'ring' ? (tg.r1 + tg.r2) / 2 : tg.shape === 'cone' ? tg.r * 0.7 : tg.len * 0.6;
          p.x = tg.x + Math.cos(ang) * k; p.y = tg.y + Math.sin(ang) * k;
          if (Math.hypot(p.x - e.x, p.y - e.y) < e.r + p.r + 4) { p.x = e.x + Math.cos(ang) * (e.r + p.r + 8); p.y = e.y + Math.sin(ang) * (e.r + p.r + 8); }
        }
        h.step(1);
        assert.equal(p.hp, p.maxHp, id + ' ' + a.id + ' 予兆の間に被弾 t=' + act.t.toFixed(2));
      }
      p.buffs.invuln = 1e9;
      idle(h);
    }
  }
});

test('1 発の上限：強敵の攻撃は満タンから 1 発では倒されない（既存の敵のダメージは従来どおり）', () => {
  const h = eliteBattle('em_crimson_lord', { solo: true });
  const { b, e } = h;
  const p = b.player;
  idle(h);
  e.atk = 1e12;
  p.buffs = {}; p.shield = false; p.iframes = 0; p.hp = p.maxHp;
  let hit = 0;
  for (const a of ELITE_MONSTERS.em_crimson_lord.attacks) {
    idle(h);
    const act = startAttack(b, e, a);
    for (let i = 0; i < 900 && e.em.act; i++) {
      const tg = act.tgs.find((t) => t.t >= 0 && !t.fired) || act.tgs[act.tgs.length - 1];
      if (tg && tg.shape !== 'path') { p.x = tg.x + (tg.shape === 'ring' ? (tg.r1 + tg.r2) / 2 : tg.shape === 'cone' || tg.shape === 'rect' ? Math.cos(tg.ang) * 40 : 0); p.y = tg.y + (tg.shape === 'cone' || tg.shape === 'rect' ? Math.sin(tg.ang) * 40 : 0); }
      const hp0 = p.hp;
      h.step(1);
      if (p.hp < hp0) { hit++; assert.ok(hp0 - p.hp <= p.maxHp * ELITE_HIT_CAP + 1e-6, '1 発で ' + ((hp0 - p.hp) / p.maxHp).toFixed(2)); }
      p.hp = p.maxHp; p.iframes = Math.min(p.iframes, 0.6);
    }
  }
  assert.ok(hit > 0, '一度も当たらなかった');
  assert.equal(p.dead, false);
  const K = 25 * b.atkMulF, want = 30 * (1 - b.st.armor) * (K / (K + b.defF));
  p.iframes = 0; p.dashT = 0; p.hp = p.maxHp; p.buffs = {};
  b.hurtPlayer(30);
  assert.ok(Math.abs((p.maxHp - p.hp) - want) < 1e-9);
});

test('48 種すべてを実行できる：第一形態・第二形態・怒りで予兆か弾か召喚が出て、攻撃が終わる', () => {
  for (const id of ELITE_IDS) {
    const h = eliteBattle(id, { seed: 5 });
    const { b, e } = h;
    b.player.buffs.invuln = 1e9;
    const run = (phase) => {
      for (const a of ELITE_MONSTERS[id].attacks) {
        idle(h);
        const n0 = { tel: 0, bul: 0, sum: 0 };
        startAttack(b, e, a);
        for (let i = 0; i < 1200 && e.em.act; i++) {
          n0.tel = Math.max(n0.tel, b.telegraphs.filter((t) => t.owner === e.id && t.dmg > 0).length);
          n0.bul = Math.max(n0.bul, b.ebullets.filter((x) => x.owner === e.id).length);
          n0.sum = Math.max(n0.sum, e.em.summons.length);
          h.step(1);
        }
        assert.ok(!e.em.act, `${id} ${a.id}（${phase}）が終わらない`);
        assert.ok(n0.tel + n0.bul + n0.sum > 0, `${id} ${a.id}（${phase}）で何も出ない`);
      }
    };
    run('第一形態');
    e.hp = e.maxHp * 0.45; h.step(2); idle(h); assert.equal(e.em.phase, 2, id);
    run('第二形態');
    e.hp = e.maxHp * 0.15; h.step(2); idle(h); assert.ok(e.em.enraged, id);
    run('怒り');
  }
});

test('形態変化：第二形態・怒りは 1 回ずつ。切り替えの間は予兆・弾が消え、主人公は無敵', () => {
  const h = eliteBattle('em_phoenix');
  const { b, e, ev } = h;
  b.player.buffs.invuln = 1e9;
  idle(h);
  e.hp = e.maxHp * 0.49;
  let sawTrans = false;
  for (let i = 0; i < 300; i++) {
    h.step(1);
    if (e.em.state === 'trans') {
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
  assert.equal(ev.filter((x) => x.type === 'elitePhase').length, 1);
  assert.equal(ev.filter((x) => x.type === 'eliteEnrage').length, 1);
  assert.equal(e.em.phase, 2);
  assert.ok(e.em.enraged);
});

test('出現：強敵は「強敵出現」の予告（eliteWarning）から出る。登場の間は攻撃しない。通常ボス・巨大ボスの予告は出ない', () => {
  const st = freshState({ maxStage: 20 });
  const stage = ELITE_STAGES[0];
  const b = new Battle({ stage, stats: computeStats(st, st.selectedChar), charDef: CHAR_BY_ID[st.selectedChar], seed: 3, headless: true });
  const ev = [];
  b.player.buffs.invuln = 1e9;
  let enterTel = 0;
  for (let i = 0; i < (stage.objective.at + 8) * 30; i++) {
    if (b.awaitingChoice) b.choose(0); if (b.chestOpen) b.closeChest();
    b.update(1 / 30); ev.push(...b.drainEvents());
    const e = b.enemies.find((x) => x.eliteMon && !x.dead);
    if (e && e.em.state === 'enter' && b.telegraphs.some((t) => t.owner === e.id)) enterTel++;
  }
  assert.equal(ev.filter((x) => x.type === 'bossWarning').length, 0);
  assert.equal(ev.filter((x) => x.type === 'giantWarning').length, 0);
  assert.equal(ev.filter((x) => x.type === 'eliteWarning').length, 1);
  assert.equal(ev.filter((x) => x.type === 'eliteSpawn').length, 1);
  const iw = ev.findIndex((x) => x.type === 'eliteWarning'), is = ev.findIndex((x) => x.type === 'eliteSpawn');
  assert.ok(iw < is);
  assert.equal(enterTel, 0, '登場中に予兆');
  assert.ok(b.enemies.some((x) => x.eliteMon && !x.dead));
  // 強敵は巨大ボスではない（別の分類）
  assert.ok(!b.enemies.some((x) => x.giant));
});

test('討伐：攻撃・召喚・床が止まり、報酬は 1 回だけ。通常ステージの進行は変わらない。再討伐は再討伐の報酬', () => {
  const h = eliteBattle('em_lich');
  const { b, e, ev, st } = h;
  b.player.buffs.invuln = 1e9;
  idle(h);
  startAttack(b, e, ELITE_MONSTERS.em_lich.attacks.find((a) => a.id === 'li_raise'));
  h.step(150);
  idle(h);
  assert.ok(e.em.summons.length > 0, '召喚されていない');
  startAttack(b, e, ELITE_MONSTERS.em_lich.attacks.find((a) => a.id === 'li_soul'));
  h.step(40);
  e.hp = 0; b.killEnemy(e); b.killEnemy(e);
  for (let i = 0; i < 600 && !b.over; i++) {
    h.step(1);
    assert.equal(b.telegraphs.filter((t) => t.owner === e.id).length, 0);
    assert.equal(b.ebullets.filter((x) => x.owner === e.id).length, 0);
    assert.equal(b.enemies.filter((m) => !m.dead && m.summonOf === e.id).length, 0);
    assert.equal(b.gw ? b.gw.floors.length : 0, 0);
  }
  assert.ok(b.over);
  assert.equal(ev.filter((x) => x.type === 'eliteDefeat').length, 1);
  const sum = b.result;
  assert.ok(sum.cleared);
  assert.equal(sum.eliteMonKilled, 'em_lich');
  const maxBefore = st.progress.maxStage = 12;
  const lastBefore = st.progress.lastStage;
  const tenBefore = !!(st.gacha && st.gacha.tenUnlocked);
  const d0 = st.currencies.diamond;
  const r1 = applyBattleResult(st, sum);
  assert.ok(r1.ok);
  assert.ok(r1.eliteMon && r1.eliteMon.first);
  assert.ok(r1.lines.some((l) => l.diamond === REWARD.eliteFirstKill));
  assert.equal(r1.rare.length, 1);
  assert.ok(r1.awaken >= REWARD.eliteAwakenFirst);
  assert.ok(st.currencies.diamond >= d0 + REWARD.eliteFirstKill);
  assert.equal(st.progress.maxStage, maxBefore);
  assert.equal(st.progress.lastStage, lastBefore);
  assert.equal(!!(st.gacha && st.gacha.tenUnlocked), tenBefore);
  assert.equal(st.codex.elites.em_lich, 1);
  assert.ok(st.progress.cleared[h.stage.id]);
  const r2 = applyBattleResult(st, sum);
  assert.ok(r2.duplicate);
  assert.equal(st.codex.elites.em_lich, 1);
  const h2 = eliteBattle('em_lich', { seed: 8 });
  h2.b.player.buffs.invuln = 1e9;
  h2.e.hp = 0; h2.b.killEnemy(h2.e);
  for (let i = 0; i < 600 && !h2.b.over; i++) h2.step(1);
  const r3 = applyBattleResult(st, h2.b.result);
  assert.ok(r3.ok && r3.eliteMon && !r3.eliteMon.first);
  assert.ok(r3.lines.some((l) => l.diamond === REWARD.eliteRepeat));
  assert.equal(r3.rare.length, 0);
  assert.equal(st.codex.elites.em_lich, 2);
});

test('同じ攻撃を続けて出さない・攻撃の後には間がある（長い戦闘の AI）', () => {
  for (const id of ['em_frost_werewolf', 'em_medusa', 'em_mechanical_golem', 'em_angel_knight']) {
    const h = eliteBattle(id, { seed: 11 });
    const { b, e } = h;
    b.player.buffs.invuln = 1e9;
    const seq = [];
    let last = null, endT = -1, minGap = 9;
    for (let i = 0; i < 60 * 70; i++) {
      const an = i / 240, dd = 170 + Math.sin(i / 400) * 90;
      b.player.x = e.x + Math.cos(an) * dd; b.player.y = e.y + Math.sin(an) * dd;
      h.step(1);
      const a = e.em.act;
      if (a && a !== last) { if (endT >= 0) minGap = Math.min(minGap, b.t - endT); seq.push(a.a.id); last = a; }
      if (!a && last && endT < 0) endT = b.t;
      if (a) endT = -1;
    }
    assert.ok(seq.length >= 8, id + ' 攻撃回数 ' + seq.length);
    for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1], id + ' 同じ攻撃が連続：' + seq.join(','));
    assert.equal(new Set(seq).size, 3, id + ' 使う攻撃が偏る：' + seq.join(','));
    assert.ok(minGap >= 0.3, id + ' 攻撃の間 ' + minGap);
  }
});

test('間合いを詰める跳躍：遠くのプレイヤーへ跳ぶ。跳躍中はダメージも予兆も無く、形態も切り替わらない。手前に降りて重ならない', () => {
  for (const id of ['em_dark_knight', 'em_frost_werewolf', 'em_phoenix']) {
    const h = eliteBattle(id, { seed: 5, solo: true });
    const { b, e } = h;
    idle(h);
    const p = b.player;
    let seen = 0, landed = 0, telDuring = 0, hurt = 0, transDuring = 0;
    b.player.buffs.invuln = 0;
    p.hp = p.maxHp;
    for (let i = 0; i < 60 * 12 && landed < 2; i++) {
      // プレイヤーは遠くで止まっている（強敵から 430px の位置を保つ）
      const ang = Math.atan2(p.y - e.y, p.x - e.x) || 0;
      if (e.em.state !== 'leap') { p.x = e.x + Math.cos(ang) * 430; p.y = e.y + Math.sin(ang) * 430; }
      const hp0 = p.hp, tel0 = b.telegraphs.length;
      const was = e.em.state;
      if (was === 'leap' && landed === 1 && e.em.phase === 1) e.hp = e.maxHp * 0.45; // 2 回目の跳躍の途中で第二形態の HP に
      h.step(1);
      if (was === 'leap') {
        if (b.telegraphs.length > tel0) telDuring++;
        if (p.hp < hp0) hurt++;
        if (e.em.state === 'trans') transDuring++;
        if (e.em.state !== 'leap') {
          landed++;
          const d = Math.hypot(p.x - e.x, p.y - e.y);
          assert.ok(d >= e.r + 34 - 2, id + ' 降りた位置が近すぎる ' + d.toFixed(1));
          assert.ok(d <= 430, id + ' 近づいていない');
        }
      } else if (e.em.state === 'leap') seen++;
      if (e.em.act && e.em.state !== 'leap' && seen && !landed) break;
    }
    assert.ok(seen >= 1, id + ' 跳躍しない');
    assert.ok(landed >= 1, id + ' 着地しない');
    assert.equal(telDuring, 0, id + ' 跳躍中に予兆');
    assert.equal(hurt, 0, id + ' 跳躍中にダメージ');
    assert.equal(transDuring, 0, id + ' 跳躍中に形態の切り替え');
    assert.equal(e.em.jumpH, 0);
  }
});

test('よろめき：短時間に大ダメージで崩れ、被ダメージ増加。終わると一定時間たまらない', () => {
  const h = eliteBattle('em_ice_golem');
  const { b, e, ev } = h;
  b.player.buffs.invuln = 1e9;
  idle(h);
  for (let i = 0; i < 30 && e.em.state !== 'stagger'; i++) b.hit(e, e.maxHp * 0.01, false, 0, 0);
  assert.equal(e.em.state, 'stagger');
  h.step(2);
  assert.ok(e.dmgTakenMul > 1);
  h.step(60 * 3);
  assert.notEqual(e.em.state, 'stagger');
  assert.ok(e.em.stgLock > 0);
  assert.equal(ev.filter((x) => x.type === 'eliteStagger' && x.on).length, 1);
});

test('解放：ステージ 3 クリアで強敵討伐。1 体ずつ順番に（前の強敵の討伐が必要）。通常・巨大ボスの一覧は変わらない', () => {
  const st = freshState({ maxStage: 2 });
  assert.equal(eliteModeOpen(st), false);
  assert.equal(eliteStageUnlocked(st, ELITE_STAGES[0]), false);
  st.progress.maxStage = 3;
  assert.equal(eliteModeOpen(st), true);
  assert.equal(eliteStageUnlocked(st, ELITE_STAGES[0]), true);
  assert.equal(eliteStageUnlocked(st, ELITE_STAGES[1]), false);
  st.progress.cleared.e1 = { clears: 1 };
  st.progress.maxStage = 20;
  assert.equal(eliteStageUnlocked(st, ELITE_STAGES[1]), true);
  assert.equal(STAGES.length, 20);
  assert.equal(GIANT_STAGES.length, 16);
  for (const s of ELITE_STAGES) { assert.equal(STAGE_BY_ID[s.id], s); assert.ok(!STAGES.includes(s)); assert.ok(!GIANT_STAGES.includes(s)); }
  assert.equal(ELITE_STAGES.length, 16);
});
