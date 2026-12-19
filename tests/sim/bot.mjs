// ヘッドレス戦闘シミュレーション用の簡易プレイヤーAI（テスト・バランス調整用）
import { Battle } from '../../js/battle/engine.js';
import { STAGE_BY_ID } from '../../js/data/stages.js';
import { CHAR_BY_ID } from '../../js/data/characters.js';
import { computeStats } from '../../js/systems/stats.js';

export function botInput(b) {
  const p = b.player;
  let fx = 0, fy = 0;
  for (const e of b.enemies) {
    if (e.dead) continue;
    const dx = p.x - e.x, dy = p.y - e.y, d2 = dx * dx + dy * dy;
    const R = e.giant ? 190 : e.boss ? 320 : 170; // 巨大ボスは攻撃が届く距離で戦う（予兆は下で避ける）
    if (d2 < R * R && d2 > 1) { const d = Math.sqrt(d2); const w = (R - d) / R * (e.boss ? 3 : 1); fx += dx / d * w; fy += dy / d * w; }
  }
  for (const bl of b.ebullets) {
    const dx = p.x - bl.x, dy = p.y - bl.y, d2 = dx * dx + dy * dy;
    if (d2 < 90 * 90 && d2 > 1) { const d = Math.sqrt(d2); fx += dx / d * 1.5; fy += dy / d * 1.5; }
  }
  for (const t of b.telegraphs) {
    if (t.dmg <= 0) continue;
    if (b.inTelegraph(t, p.x, p.y, p.r + 30)) {
      let dx = p.x - t.x, dy = p.y - t.y;
      if (t.shape === 'rect') { dx = -Math.sin(t.ang); dy = Math.cos(t.ang); const side = (p.x - t.x) * dx + (p.y - t.y) * dy; if (side < 0) { dx = -dx; dy = -dy; } }
      if (t.shape === 'ring') { dx = t.x - p.x; dy = t.y - p.y; }
      const d = Math.hypot(dx, dy) || 1; fx += dx / d * 4; fy += dy / d * 4;
    }
  }
  for (const h of b.hazards) {
    const dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy) || 1;
    if (d < h.r + 50) { fx += dx / d * 2; fy += dy / d * 2; }
  }
  // 経験値へ寄る
  let best = null, bd = 260 * 260;
  for (const pk of b.pickups) { const d2 = (pk.x - p.x) ** 2 + (pk.y - p.y) ** 2; if (d2 < bd) { bd = d2; best = pk; } }
  if (best) { const dx = best.x - p.x, dy = best.y - p.y, d = Math.hypot(dx, dy) || 1; fx += dx / d * 0.6; fy += dy / d * 0.6; }
  if (b.arena) { const dx = b.arena.x - p.x, dy = b.arena.y - p.y, d = Math.hypot(dx, dy); if (d > b.arena.r * 0.6) { fx += dx / d * 1.5; fy += dy / d * 1.5; } }
  // ゆるやかな周回
  fx += Math.cos(b.t * 0.3) * 0.25; fy += Math.sin(b.t * 0.3) * 0.25;
  const l = Math.hypot(fx, fy);
  if (l > 0.05) b.setInput(fx / l, fy / l); else b.setInput(0, 0);
  // 危険時に回避
  const danger = b.telegraphs.some((t) => t.dmg > 0 && t.t > t.warn - 0.2 && b.inTelegraph(t, p.x, p.y, p.r)) ||
    b.ebullets.some((bl) => (bl.x - p.x) ** 2 + (bl.y - p.y) ** 2 < 40 * 40);
  if (danger) b.requestDash();
  if (p.ult >= 100) b.requestUlt();
}

export function botChoose(b) {
  const cs = b.choices;
  let idx = 0, bestScore = -1;
  cs.forEach((c, i) => {
    let s = b.rng();
    if (c.type === 'weapon' && !c.isNew) s += 3;
    if (c.type === 'weapon' && c.isNew && b.weapons.length < 4) s += 2;
    if (c.type === 'passive' && ['might', 'haste', 'area', 'amount', 'vitality'].includes(c.id)) s += 1.5;
    if (c.evo) s += 2;
    if (s > bestScore) { bestScore = s; idx = i; }
  });
  b.choose(idx);
}

export function runBattle(state, stageId, opts = {}) {
  const stage = STAGE_BY_ID[String(stageId)];
  const charId = opts.charId || state.selectedChar;
  const stats = computeStats(state, charId);
  const b = new Battle({ stage, stats, charDef: CHAR_BY_ID[charId], seed: opts.seed || 1234, headless: true, evolutionUnlocked: (state.progress.maxStage || 0) >= 15, forceMimicAt: opts.forceMimicAt });
  const dt = 1 / 30;
  let steps = 0;
  const maxSteps = (opts.maxTime || 600) / dt;
  let minHp = 1;
  while (!b.over && steps < maxSteps) {
    if (b.awaitingChoice) botChoose(b);
    if (b.chestOpen) b.closeChest();
    botInput(b);
    b.update(dt);
    b.drainEvents();
    minHp = Math.min(minHp, b.player.hp / b.player.maxHp);
    steps++;
  }
  const r = b.result || b.summary(false);
  r.minHp = minHp; r.finalLevel = b.level; r.timedOut = !b.over;
  return { b, r };
}
