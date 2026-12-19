// 強敵討伐（強敵モンスター 16 体）のバランス・シミュレーション
//   メインのステージを「普通のプレイヤー」の育成込みで進め（progression.mjs と同じ育成）、
//   強敵が解放されたら挑戦する。討伐までの時間・挑戦回数・最低 HP・被弾・出した攻撃・形態・よろめきを記録する。
//   node tests/sim/elite.mjs [seed] [--json 出力先] [--naive] [--nogacha]
import fs from 'node:fs';
import { createDefaultState, migrate } from '../../js/state/state.js';
import { applyBattleResult } from '../../js/systems/rewards.js';
import { levelUp, limitBreak, selectChar } from '../../js/systems/characters.js';
import { autoEquip, enhance, dismantle, bulkTargets } from '../../js/systems/equipment.js';
import { pull, canPull } from '../../js/systems/gacha.js';
import { buy, refreshShop } from '../../js/systems/shop.js';
import { charPower } from '../../js/systems/stats.js';
import { ELITE_STAGES, ELITE_MONSTERS, eliteStageUnlocked } from '../../js/data/eliteMonsters.js';
import { makeRng } from '../../js/core/rng.js';
import { fmt } from '../../js/core/format.js';
import { Battle } from '../../js/battle/engine.js';
import { STAGE_BY_ID, recommendedPower } from '../../js/data/stages.js';
import { CHAR_BY_ID } from '../../js/data/characters.js';
import { computeStats } from '../../js/systems/stats.js';
import { runBattle, botInput, botChoose } from './bot.mjs';

const seed = Number(process.argv[2] || 1);
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
// --naive: 予兆を見ない（避けない・回避ボタンを押さない）プレイヤー。強敵の攻撃が「脅威として十分か」「即死しないか」を見る
const naive = process.argv.includes('--naive');
// --nogacha: ガチャを引かない育成（progression.mjs --nogacha と同じ。推奨戦闘力に近い強さで挑む）
const NOGACHA = process.argv.includes('--nogacha');
// --diag: 強敵の状態ごとの時間（秒）と、狙った攻撃に届かなかった回数も出す（AI の調整用）
const DIAG = process.argv.includes('--diag');
function naiveInput(b) {
  const p = b.player, e = b.boss;
  if (!e || e.dead) { botInput(b); return; }
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
  const want = (e.r || 40) + 110;
  // ボスの周りをゆっくり回りながら殴る（予兆・弾は無視）
  let fx = -dy / d * 0.8 + dx / d * (want - d) / 60, fy = dx / d * 0.8 + dy / d * (want - d) / 60;
  const l = Math.hypot(fx, fy) || 1; b.setInput(fx / l, fy / l);
  if (p.ult >= 100) b.requestUlt();
}
const rng = makeRng(seed);
const st = migrate(createDefaultState());
const log = [], rows = [];

/** 強敵戦（bot.mjs の runBattle と同じ操作）。被弾・形態・よろめきも数える */
function runElite(stageId, seedV) {
  const stage = STAGE_BY_ID[stageId];
  const stats = computeStats(st, st.selectedChar);
  const b = new Battle({ stage, stats, charDef: CHAR_BY_ID[st.selectedChar], seed: seedV, headless: true, evolutionUnlocked: (st.progress.maxStage || 0) >= 15 });
  const dt = 1 / 30;
  let minHp = 1, hits = 0, hurtSum = 0, bossT0 = 0, breaks = 0, phase2 = false, enrage = false, maxHit = 0;
  const states = {};
  let wantT = 0, lastWant = null, miss = 0, distSum = 0, distN = 0;
  for (let i = 0; i < 900 / dt && !b.over; i++) {
    if (b.awaitingChoice) botChoose(b);
    if (b.chestOpen) b.closeChest();
    if (naive && b.boss && b.boss.eliteMon) naiveInput(b); else botInput(b);
    b.update(dt);
    for (const ev of b.drainEvents()) {
      if (ev.type === 'hurt' && b.boss && b.boss.eliteMon) { hits++; const f = ev.dmg / b.player.maxHp; hurtSum += f; maxHit = Math.max(maxHit, f); }
      if (ev.type === 'eliteSpawn') bossT0 = b.t;
      if (ev.type === 'eliteStagger' && ev.on) breaks++;
      if (ev.type === 'elitePhase') phase2 = true;
      if (ev.type === 'eliteEnrage') enrage = true;
    }
    minHp = Math.min(minHp, b.player.hp / b.player.maxHp);
    const E = b.boss && b.boss.eliteMon && !b.boss.dead ? b.boss : null;
    if (DIAG && E) {
      const k = E.em.state + (E.em.want && E.em.state !== 'windup' && E.em.state !== 'active' && E.em.state !== 'recovery' ? '+want' : '');
      states[k] = (states[k] || 0) + dt;
      if (E.em.want && E.em.want !== lastWant) { lastWant = E.em.want; wantT = 0; }
      if (E.em.want) wantT += dt;
      if (!E.em.want && lastWant) { if (wantT > 1.55) miss++; lastWant = null; }
      distSum += Math.hypot(b.player.x - E.x, b.player.y - E.y); distN++;
    }
  }
  const r = b.result || b.summary(false);
  r.minHp = minHp;
  const diag = DIAG ? { states: Object.fromEntries(Object.entries(states).map(([k, v]) => [k, Math.round(v)])), miss, dist: Math.round(distSum / Math.max(1, distN)) } : undefined;
  return { b, r, x: { hits, hurt: +hurtSum.toFixed(2), maxHit: +maxHit.toFixed(2), fight: Math.round(b.t - bossT0), breaks, phase2, enrage, diag } };
}

function develop() {
  if (!NOGACHA) while (canPull(st, 'char', 10).ok) pull(st, 'char', 10, rng);
  for (const id in st.characters) while (limitBreak(st, id).ok) { /* 欠片を消費 */ }
  let best = st.selectedChar, bp = charPower(st, best);
  for (const id in st.characters) { const p = charPower(st, id); if (p.gt(bp)) { bp = p; best = id; } }
  selectChar(st, best);
  levelUp(st, best, 999);
  if (st.progress.maxStage >= 3) {
    autoEquip(st, best);
    for (const slot in st.equipment.equipped) { const uid = st.equipment.equipped[slot]; if (uid) enhance(st, uid, 3, rng); }
    levelUp(st, best, 999);
    const junk = bulkTargets(st, 1).map((i) => i.uid);
    if (st.equipment.items.length > 60) dismantle(st, junk);
  }
}
let battles = 0;
function tryElites() {
  for (const gs of ELITE_STAGES) {
    if (st.progress.cleared[gs.id] || !eliteStageUnlocked(st, gs)) continue;
    let tries = 0, last = null;
    for (;;) {
      develop();
      const { b, r, x } = runElite(gs.id, seed * 5000 + battles);
      battles++; tries++;
      const res = applyBattleResult(st, r, rng);
      const boss = b.boss && b.boss.eliteMon ? b.boss : null;
      last = { id: gs.id, boss: gs.eliteBoss, cleared: r.cleared, time: Math.round(r.time), minHp: +r.minHp.toFixed(2), level: r.level,
        hpLeft: boss ? +(boss.hp / boss.maxHp).toFixed(2) : 0, phase: boss ? boss.em.phase : 'dead', enraged: boss ? boss.em.enraged : null,
        used: b.eliteMonUsed || (boss ? boss.em.used : null), dia: res.diamond, items: res.items ? res.items.length : 0, power: fmt(charPower(st, st.selectedChar)), tries, ...x };
      if (r.cleared || tries >= 6) break;
    }
    rows.push(last);
    log.push(`${last.id.padEnd(4)} ${ELITE_MONSTERS[last.boss].name.padEnd(8, '　')} ${last.cleared ? 'CLEAR' : 'FAIL '} tries ${tries} fight ${String(last.fight).padStart(3)}s 被弾 ${last.hits}回 計${last.hurt} 最大${last.maxHit} stagger ${last.breaks} p2 ${last.phase2 ? 'o' : '-'} 怒 ${last.enrage ? 'o' : '-'} minHp ${last.minHp.toFixed(2)} Lv${last.level} power ${last.power} / rec ${fmt(recommendedPower(STAGE_BY_ID[last.id].num))} 攻撃 ${JSON.stringify(last.used)}` + (last.diag ? '\n      状態 ' + JSON.stringify(last.diag) : ''));
    if (!last.cleared) break;
  }
}
for (let stage = 1; stage <= 20; stage++) {
  let tries = 0;
  for (;;) {
    refreshShop(st); buy(st, 'free_dia'); buy(st, 'free_gold');
    develop();
    const { r } = runBattle(st, stage, { seed: seed * 1000 + battles, maxTime: 900 });
    battles++; tries++;
    applyBattleResult(st, r, rng);
    if (r.cleared || tries > 15) break;
  }
  tryElites();
}
console.log(log.join('\n'));
const cleared = rows.filter((r) => r.cleared).length;
console.log(`強敵討伐 ${cleared} / ${ELITE_STAGES.length}  maxStage ${st.progress.maxStage}`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ seed, rows }, null, 1));
