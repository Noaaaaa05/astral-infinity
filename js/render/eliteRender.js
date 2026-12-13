// =============================================================
// 強敵モンスター（強敵討伐）の描画
//   本体：提供アニメーション（assets/battle/elite_animations/{素材ID}_{動作}.webp → manifest の eanim/{素材ID}_{動作}）を
//         動作ごとのコマ数・コマの長さ（motion.json → manifest）でコマ送りする。コマ数はコードに書かない。
//         無い動作は ELITE_ACT_FALLBACK（eliteMonsters.js）で近い動作に置き換え、足りない演出（溜め・オーラ・残像・
//         被弾の光・よろめき・防御・弱点）はここで重ねる。静止画を滑らせるだけの表示はしない。
//         攻撃の動作は「当たるコマ」が予兆の終わり（判定の瞬間）に来るよう、前後を別々に伸縮する（e.ea.hit / hf）。
//   出現：予告中は出現位置に属性色の魔法陣と集まる粒、出現の瞬間に属性の出現エフェクト（def.fx.spawn）。
//   撃破：死亡 → 消滅の動作、属性の撃破エフェクト（def.fx.defeat）と崩れる粒。
//   どれも見た目だけ。判定・時間はエンジン（battle/eliteAI.js）が持つ。予兆は giantRender の drawGiantTelegraph を使う。
// =============================================================
import { ELITE_ACT_FALLBACK, ELITE_MONSTERS, ELITE_WARN_TIME, ELITE_INTRO_TIME } from '../data/eliteMonsters.js';
import { animFrameRect, assetEntry, assetSpriteFit } from './assets.js';
import { bossSprite } from './sprites.js';
import { HIT_FRAC } from './giantRender.js';
import { rgba } from '../core/util.js';

const TAU = Math.PI * 2;
/** 足元：強敵の中心（e.y）から下へ e.r × この値 */
export const ELITE_FOOT = 0.6;
/** 属性ごとの溜め・粒の色（予兆中の光） */
const ELEM_GLOW = { fire: '#ff7a2a', ice: '#9fe8ff', thunder: '#ffe14d', wind: '#8aff6a', light: '#fff0a0', dark: '#b06bff' };

function has(art, act) { return !!assetEntry('eanim', art + '_' + act); }
/**
 * 動作名 → 実際に使う素材の動作名（無ければ代わりを順に探す。最後は idle）。
 *   lookup(art, act) で有無を調べる（テストでは manifest を直接渡す）
 */
export function resolveEliteAct(art, act, lookup = has, depth = 0) {
  if (lookup(art, act)) return act;
  if (depth < 3) {
    for (const alt of ELITE_ACT_FALLBACK[act] || []) {
      const r = resolveEliteAct(art, alt, lookup, depth + 1);
      if (r) return r;
    }
  }
  return depth ? null : (lookup(art, 'idle') ? 'idle' : null);
}
/**
 * 動作の経過時間 → コマ番号（0..n-1）。
 *   繰り返し（待機・移動）：コマの長さ ms で回す。1 回だけ（攻撃など）：動作の長さ dur に合わせて伸縮する。
 *   hit（判定の瞬間）があれば、その瞬間に「当たるコマ」（ea.hf、無ければ HIT_FRAC の位置）の真ん中が来るよう前後を別々に伸縮する。
 */
export function eliteFrameIndex(n, ms, ea, now) {
  if (n <= 1) return 0;
  const el = Math.max(0, now - ea.start);
  if (ea.loop) return Math.floor(el * 1000 / (ms || 120)) % n;
  const dur = ea.dur > 0 ? ea.dur : n * (ms || 120) / 1000;
  const HF = ea.hf > 0 ? ea.hf : HIT_FRAC;
  const hf = (Math.min(n - 1, Math.floor(HF * n)) + 0.5) / n;
  let k;
  if (ea.hit > 0 && ea.hit < dur) k = el < ea.hit ? (el / ea.hit) * hf : hf + ((el - ea.hit) / (dur - ea.hit)) * (1 - hf);
  else k = el / dur;
  return Math.min(n - 1, Math.floor(Math.max(0, Math.min(1, k)) * n));
}
/** コマの並べ替え（def.order：出現の動作が逆順に描かれている素材など）。無ければそのまま */
function orderedFrame(def, act, f) {
  const o = def.order && def.order[act];
  return o ? o[Math.min(o.length - 1, f)] : f;
}
function frameCount(def, act, ent) {
  const o = def.order && def.order[act];
  return o ? o.length : ent.frames || 1;
}

/** 左右反転するか：横向きの素材（manifest の face）だけ、強敵の向きに合わせて反転する。正面向きの素材は反転しない */
function faceFlip(face, ent) { return !!ent.face && (face || 1) * ent.face < 0; }
/** 1 コマを足元基準で描く。wpp＝元 1px あたりのワールド単位 */
function blit(g, R, x, footY, wpp, flip) {
  const w = R.sw * wpp, h = R.sh * wpp;
  const ox = R.ox * wpp, oy = R.oy * wpp;
  if (flip) {
    g.save(); g.translate(x, footY); g.scale(-1, 1);
    g.drawImage(R.img, R.sx, R.sy, R.sw, R.sh, -ox, -oy, w, h);
    g.restore();
  } else g.drawImage(R.img, R.sx, R.sy, R.sw, R.sh, x - ox, footY - oy, w, h);
}
/** 今のコマ（素材が未読み込みなら待機の 1 コマ目、それも無ければ null） */
function frameOf(def, ea, now) {
  const art = def.art;
  const act = resolveEliteAct(art, ea.act) || 'idle';
  const key = art + '_' + act;
  const ent = assetEntry('eanim', key);
  if (ent) {
    const n = frameCount(def, act, ent);
    const f = orderedFrame(def, act, eliteFrameIndex(n, ent.ms, ea, now));
    const R = animFrameRect('eanim', key, f);
    if (R) return { R, ent, act };
  }
  const e0 = assetEntry('eanim', art + '_idle');
  const R0 = e0 && animFrameRect('eanim', art + '_idle', 0);
  return R0 ? { R: R0, ent: e0, act: 'idle' } : null;
}

/** 飛行型の高さ（見た目だけ） */
export function eliteHover(e) { return e.em ? (e.em.hov || 0) + (e.em.jumpH || 0) : 0; }

/**
 * 強敵の本体。影 → オーラ（第二形態・怒り）→ 溜めの光 → 残像 → 本体 → 被弾の光 → よろめき・防御・弱点 → 状態異常。
 *   素材がまだ読み込まれていなければ 1 枚絵（belite）、それも無ければ手続き描画。どの場合も true（従来の描き方に落とさない）
 */
export function drawElite(Rr, g, b, e) {
  const m = e.em, def = m && m.def;
  if (!def) return false;
  const now = b.t;
  const low = Rr.lowFx || Rr.lowLoad;
  const H = def.size;
  const hov = eliteHover(e);
  const footY = e.y + e.r * ELITE_FOOT;
  const bodyY = footY - hov;
  const a = e.alpha === undefined ? 1 : e.alpha;
  const F = Rr.useArt && e.ea ? frameOf(def, e.ea, now) : null;
  // 影（飛んでいる間は小さく薄く）
  const shK = hov ? Math.max(0.45, 1 - hov / 90) : 1;
  Rr.drawSprite(g, Rr.shadow(), e.x, footY - 2, H * 0.34 / 20 * shK, (hov ? 0.6 : 0.9) * a);
  // 足元の輪（強敵の印。第二形態以降は回る魔法陣）
  drawFootRing(Rr, g, e, def, m, footY, low, a);
  // オーラ：第二形態は属性色、怒りは赤く強く脈打つ
  if (m.phase >= 2 || m.enraged) {
    const pul = 1 + Math.sin(Rr.time * (m.enraged ? 8 : 3.5)) * (m.enraged ? 0.1 : 0.05);
    Rr.drawSprite(g, Rr.glow(m.enraged ? '#ff1a2a' : def.aura, 50), e.x, bodyY - H * 0.42, H / 80 * pul, (m.enraged ? 0.6 : 0.4) * a);
    if (!low) Rr.drawFxImage(g, m.enraged ? 'awaken_aura' : 'transcend_awaken', e.x, bodyY - H * 0.4, H * 1.15 * pul, 0, (m.enraged ? 0.36 : 0.22) * a);
  }
  // 攻撃の溜め（予兆の間）：属性色の光が体に集まる。大技は白く強く
  const act = m.act;
  if (act && m.state === 'windup' && act.t < act.hitT) drawCharge(Rr, g, e, def, act, bodyY, low);
  if (!F) { drawFallback(Rr, g, b, e, def, bodyY, a); drawOverlays(Rr, g, b, e, def, m, footY, bodyY, low); return true; }
  const ent = F.ent;
  const wpp = H / (ent.bh || 110);
  const flip = faceFlip(e.face, ent);
  g.imageSmoothingEnabled = true; // 絵画調の素材（ドット絵ではない）は補間して描く
  // 残像：突進・急降下・怒り中の移動・瞬間移動
  const moving = Math.hypot(e.vx || 0, e.vy || 0);
  const fast = (act && act.dashing) || (m.enraged && moving > 60) || m.state === 'tele';
  if (fast && !low) {
    const vx = e.vx || (e.face || 1) * 80, vy = e.vy || 0, sp = Math.hypot(vx, vy) || 1;
    const k = Math.min(34, sp * 0.05);
    for (let i = 3; i >= 1; i--) {
      g.globalAlpha = 0.13 * (4 - i) * a;
      blit(g, F.R, e.x - vx / sp * k * i, bodyY - vy / sp * k * i, wpp, flip);
    }
    g.globalAlpha = 1;
  }
  // 本体
  if (a < 1) g.globalAlpha = a;
  blit(g, F.R, e.x, bodyY, wpp, flip);
  // 被弾の光・怒りの赤み（加算で重ねる）
  const flash = e.hitFlash > 0 ? Math.min(0.55, e.hitFlash * 5) : 0;
  const red = m.enraged ? 0.1 + 0.08 * Math.sin(Rr.time * 8) : 0;
  if ((flash > 0 || red > 0) && !low) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.max(flash, red) * a;
    blit(g, F.R, e.x, bodyY, wpp, flip);
    g.globalCompositeOperation = 'source-over';
  }
  g.globalAlpha = 1;
  drawOverlays(Rr, g, b, e, def, m, footY, bodyY, low);
  return true;
}

/** 素材が無いとき：1 枚絵（belite）を足元基準で。それも無ければ手続きのボスの形（色は強敵の色） */
function drawFallback(Rr, g, b, e, def, bodyY, a) {
  const sp = Rr.useArt && assetSpriteFit('belite', def.art, def.size, Rr.s, 0, 1);
  if (sp) {
    const bob = Math.sin(Rr.time * 3) * 1.5;
    g.save(); g.translate(e.x, bodyY + bob);
    if (e.face < 0) g.scale(-1, 1);
    g.globalAlpha = a; g.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
    g.restore();
    return;
  }
  const frame = Math.floor((Rr.time * 5) % 4);
  Rr.drawSprite(g, Rr.glow(def.c2, 50), e.x, bodyY - e.r, e.r / 24, 0.5 * a);
  Rr.drawSprite(g, bossSprite('witch', e.r, frame, e.face < 0, def.c1, def.c2), e.x, bodyY - e.r * 0.8, 1, a);
}

/** 足元の輪：強敵の印（属性色の楕円）。第二形態以降は点線の魔法陣が回り、怒りでは赤く速く回る */
function drawFootRing(Rr, g, e, def, m, footY, low, a) {
  const R = def.size * 0.36;
  const col = m.enraged ? '#ff3a3a' : def.fx.circle;
  g.save(); g.translate(e.x, footY); g.scale(1, 0.34);
  g.globalAlpha = a;
  g.strokeStyle = rgba(col, 0.45 + 0.2 * Math.sin(Rr.time * 4)); g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
  if (m.phase >= 2 && !low) {
    g.rotate(Rr.time * (m.enraged ? 1.6 : 0.7));
    g.strokeStyle = rgba(col, 0.6); g.lineWidth = 2.5; g.setLineDash([14, 9]);
    g.beginPath(); g.arc(0, 0, R * 1.22, 0, TAU); g.stroke(); g.setLineDash([]);
    g.beginPath();
    for (let i = 0; i < 6; i++) { const an = i * TAU / 6; g.moveTo(Math.cos(an) * R * 0.9, Math.sin(an) * R * 0.9); g.lineTo(Math.cos(an) * R * 1.22, Math.sin(an) * R * 1.22); }
    g.stroke();
  }
  g.restore();
  g.globalAlpha = 1;
}

/** 攻撃の溜め：予兆の残りに応じて光が強くなる。大技は白い光が集まり、最後の 0.25 秒は点滅 */
function drawCharge(Rr, g, e, def, act, bodyY, low) {
  const k = Math.max(0, Math.min(1, act.t / Math.max(0.05, act.hitT)));
  const col = act.a.ult ? '#ffffff' : (ELEM_GLOW[def.elem] || def.aura);
  const cy = bodyY - def.size * 0.45;
  const fin = act.hitT - act.t < 0.25;
  const al = (0.25 + 0.45 * k) * (fin ? (Math.floor(Rr.time * 24) % 2 ? 1 : 0.55) : 1);
  Rr.drawSprite(g, Rr.glow(col, 40), e.x, cy, def.size / 75 * (0.7 + 0.5 * k), al);
  if (low) return;
  // 集まる粒（時間で位置が決まる。配列を作らない）
  const n = act.a.ult ? 14 : 8;
  g.fillStyle = rgba(col, 0.9);
  for (let i = 0; i < n; i++) {
    const ph = (Rr.time * 1.6 + i / n) % 1;
    const an = i * 2.39996 + Rr.time * 0.8;
    const rr = def.size * 0.6 * (1 - ph);
    g.globalAlpha = Math.min(1, ph * 2.5) * (0.4 + 0.6 * k);
    g.fillRect(e.x + Math.cos(an) * rr - 2, cy + Math.sin(an) * rr * 0.7 - 2, 4, 4);
  }
  g.globalAlpha = 1;
}

/** 頭上・体の上の表示：よろめき（回る星）・防御（盾の膜）・弱点（標的）・状態異常 */
function drawOverlays(Rr, g, b, e, def, m, footY, bodyY, low) {
  const H = def.size;
  const top = bodyY - H * 0.88;
  if (m.state === 'stagger') {
    g.fillStyle = '#ffe14d';
    for (let i = 0; i < 5; i++) {
      const an = Rr.time * 4 + i * TAU / 5;
      g.beginPath(); g.arc(e.x + Math.cos(an) * H * 0.22, top + Math.sin(an) * 6, 4, 0, TAU); g.fill();
    }
  }
  if (m.state === 'guard') {
    const cy = bodyY - H * 0.45, R = H * 0.5;
    const pul = 0.75 + 0.25 * Math.sin(Rr.time * 10);
    if (!low && Rr.drawFxImage(g, 'shield', e.x, cy, R * 2.2, 0, 0.5 * pul)) { /* 素材の盾 */ }
    g.strokeStyle = rgba('#bfe8ff', 0.8 * pul); g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i <= 6; i++) { const an = i * TAU / 6 + Math.PI / 6; g.lineTo(e.x + Math.cos(an) * R, cy + Math.sin(an) * R * 0.95); }
    g.stroke();
    g.fillStyle = rgba('#9fd8ff', 0.12 * pul); g.fill();
  }
  if (m.vulnT > 0 && m.state !== 'dead') {
    const cy = bodyY - H * 0.48, R = 16 + Math.sin(Rr.time * 9) * 3;
    Rr.drawSprite(g, Rr.glow('#ffe24a', 30), e.x, cy, R / 22, 0.8);
    g.strokeStyle = 'rgba(255,240,120,0.95)'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(e.x, cy, R, 0, TAU); g.stroke();
    g.beginPath();
    for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2 + Rr.time; g.moveTo(e.x + Math.cos(an) * R * 0.6, cy + Math.sin(an) * R * 0.6); g.lineTo(e.x + Math.cos(an) * R * 1.5, cy + Math.sin(an) * R * 1.5); }
    g.stroke();
  }
  // 属性の粒（待機中の存在感。軽量モードでは出さない）
  if (!low && m.state !== 'dead') {
    const cols = def.fx.dissolve, n = m.enraged ? 8 : 5;
    for (let i = 0; i < n; i++) {
      const ph = ((Rr.time * 0.5 + i * 0.29) % 1);
      g.globalAlpha = (1 - ph) * 0.6;
      g.fillStyle = cols[i % cols.length];
      g.fillRect(e.x + Math.sin(i * 7.7 + Rr.time * 0.6) * H * 0.3 - 1.5, bodyY - H * (0.1 + ph * 0.8) - 1.5, 3, 3);
    }
    g.globalAlpha = 1;
  }
  Rr.drawEnemyStatus(g, b, e, e.r, H * 0.9, bodyY);
}

/**
 * 撃破後：死亡の動作 → 消滅の動作（無ければ薄れる）。属性の撃破エフェクトと、属性色の粒が舞い上がって消える。
 *   c＝engine の b.eliteCorpse（{ x, y, r, face, id, t, hov }）
 */
export function drawEliteCorpse(Rr, g, b, c) {
  const def = ELITE_MONSTERS[c.id];
  if (!def) return;
  const art = def.art;
  const footY = c.y + (c.r || 32) * ELITE_FOOT;
  // 撃破の属性エフェクト（最初の 1 秒）
  if (c.t < 1.1 && Rr.useArt) {
    const k = c.t / 1.1;
    Rr.drawFxImage(g, def.fx.defeat, c.x, footY - def.size * 0.4, def.size * (1.1 + k * 0.6), 0, (1 - k) * 0.9);
  }
  if (!Rr.useArt) return;
  const deathAct = resolveEliteAct(art, 'death') || 'idle';
  const dEnt = assetEntry('eanim', art + '_' + deathAct);
  const despAct = has(art, 'despawn') ? 'despawn' : null;
  const dDur = dEnt ? Math.min(1.4, (dEnt.frames || 1) * (dEnt.ms || 120) / 1000) : 1;
  const xEnt = despAct ? assetEntry('eanim', art + '_despawn') : null;
  const xDur = xEnt ? Math.min(1.0, (xEnt.frames || 1) * (xEnt.ms || 120) / 1000) : 0.8;
  let act = deathAct, ea, alpha = 1;
  if (c.t < dDur || !despAct) {
    ea = { act, start: 0, dur: dDur, hit: 0, loop: false };
    if (!despAct) alpha = Math.max(0, 1 - Math.max(0, c.t - dDur) / xDur);
  } else {
    act = despAct; ea = { act, start: dDur, dur: xDur, hit: 0, loop: false };
    alpha = Math.max(0, 1 - Math.max(0, c.t - dDur - xDur * 0.6) / (xDur * 0.5));
  }
  // 飛んでいた強敵は落ちる
  const hov = (c.hov || 0) * Math.max(0, 1 - c.t / 0.5);
  if (alpha > 0) {
    const key = art + '_' + act, ent = assetEntry('eanim', key);
    if (ent) {
      const n = frameCount(def, act, ent);
      const f = orderedFrame(def, act, eliteFrameIndex(n, ent.ms, ea, c.t));
      const R = animFrameRect('eanim', key, f);
      if (R) {
        const wpp = def.size / (ent.bh || 110);
        const flip = faceFlip(c.face, ent);
        Rr.drawSprite(g, Rr.shadow(), c.x, footY - 2, def.size * 0.34 / 20, 0.9 * alpha);
        g.imageSmoothingEnabled = true;
        g.globalAlpha = alpha;
        blit(g, R, c.x, footY - hov, wpp, flip);
        const dis = Math.max(0, Math.min(1, (c.t - dDur * 0.5) / (dDur * 0.5 + xDur)));
        if (dis > 0 && !Rr.lowFx) {
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * dis * 0.5;
          blit(g, R, c.x, footY - hov, wpp, flip);
          g.globalCompositeOperation = 'source-over';
        }
        g.globalAlpha = 1;
      }
    }
  }
  // 属性の粒（崩壊）：時間から決まる位置
  if (c.t > dDur * 0.3 && c.t < dDur + xDur + 1.2) {
    const fade = Math.max(0, Math.min(1, (dDur + xDur + 1.2 - c.t) / 0.8));
    const n = Rr.lowFx ? 8 : 22, cols = def.fx.dissolve;
    for (let i = 0; i < n; i++) {
      const life = 1.3, ph = ((c.t * 0.9 + i * 0.137) % life) / life;
      const sx = c.x + Math.sin(i * 12.9898) * def.size * 0.3;
      const sy = footY - def.size * (0.1 + ((i * 7.31) % 1) * 0.7) - ph * 70;
      g.globalAlpha = (1 - ph) * 0.9 * fade;
      g.fillStyle = cols[i % cols.length];
      const s = 2.5 + (i % 3) * 1.5;
      g.fillRect(sx - s / 2 + Math.sin(c.t * 3 + i) * 5, sy - s / 2, s, s);
    }
    g.globalAlpha = 1;
  }
}

/**
 * 出現の予告 → 出現：出現位置の魔法陣（属性色）と、外から集まる属性の粒。出現の瞬間に属性の出現エフェクト。
 *   w＝b.ew（warnT＝予告の残り、introT＝予告＋登場演出の残り、sx/sy＝出現位置、warnId）
 */
export function drawEliteIntro(Rr, g, b) {
  const w = b.ew;
  if (!w || !(w.warnT > 0 || w.introT > 0) || !w.warnId) return;
  const def = ELITE_MONSTERS[w.warnId];
  if (!def) return;
  const boss = b.boss && b.boss.eliteMon && !b.boss.dead ? b.boss : null;
  const x = boss ? boss.x : w.sx, y = boss ? boss.y + boss.r * ELITE_FOOT : w.sy + def.r * ELITE_FOOT;
  const k = w.warnT > 0 ? 1 - w.warnT / ELITE_WARN_TIME : 1;
  const fade = w.warnT > 0 ? Math.min(1, k * 2.5) : Math.min(1, w.introT / 0.7);
  const R = def.size * 0.62 * (0.35 + 0.65 * Math.min(1, k * 1.4));
  const col = def.fx.circle;
  // 魔法陣：二重の輪と回るルーン（素材の魔法陣があれば重ねる）
  if (Rr.useArt) Rr.drawFxBox(g, 'boss_circle', x, y, R * 1.9, R * 0.85, 0, 0.35 * fade, 0.5);
  g.save(); g.translate(x, y); g.scale(1, 0.4); g.rotate(Rr.time * 1.1);
  g.strokeStyle = rgba(col, 0.85 * fade); g.lineWidth = 4;
  g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
  g.lineWidth = 2; g.setLineDash([12, 8]); g.beginPath(); g.arc(0, 0, R * 0.72, 0, TAU); g.stroke(); g.setLineDash([]);
  g.beginPath();
  for (let i = 0; i < 5; i++) { const an = i * TAU * 2 / 5; g.lineTo(Math.cos(an) * R * 0.72, Math.sin(an) * R * 0.72); }
  g.closePath(); g.stroke();
  g.restore();
  // 予告中：中心から光の柱が伸びていく
  if (w.warnT > 0) {
    const ph = Math.min(1, k * 1.2);
    const gr = g.createLinearGradient(x, y, x, y - 220 * ph);
    gr.addColorStop(0, rgba(col, 0.42 * fade)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(x - R * 0.3, y - 220 * ph, R * 0.6, 220 * ph);
  }
  // 集まる属性の粒（時間で位置が決まる）
  const n = Rr.lowFx ? 10 : 26, cols = def.fx.dissolve;
  for (let i = 0; i < n; i++) {
    const ph = ((Rr.time * 0.8 + i / n) % 1);
    const an = i * 2.39996 + ph * 3;
    const rr = R * 1.7 * (1 - ph);
    g.globalAlpha = fade * Math.min(1, ph * 3) * 0.9;
    g.fillStyle = cols[i % cols.length];
    g.fillRect(x + Math.cos(an) * rr - 2, y - 26 + Math.sin(an) * rr * 0.45 - ph * 50 - 2, 4, 4);
  }
  g.globalAlpha = 1;
  // 出現の瞬間（予告が終わってから 1 秒）：属性の出現エフェクト
  if (w.warnT <= 0 && Rr.useArt) {
    const since = ELITE_INTRO_TIME - Math.max(0, w.introT);
    if (since < 1.4) {
      // 強敵の足元から背後へ立ち上がる（強敵より下の層に描くので、出現モーションは隠れない）
      const q = since / 1.4;
      Rr.drawFxImage(g, def.fx.spawn, x, y - def.size * 0.45, def.size * (1.0 + q * 0.45), 0, Math.min(1, since * 8) * Math.pow(1 - q, 1.5) * 0.95);
    }
  }
}
/** 予告中の画面の暗転（スクリーン座標）。予告の間は暗く、出現の瞬間から明るく戻る */
export function eliteDarken(b) {
  const w = b.ew;
  if (!w) return 0;
  if (w.warnT > 0) return Math.min(0.45, (ELITE_WARN_TIME - w.warnT) * 0.45);
  if (w.introT > 0) return Math.min(0.45, w.introT / ELITE_INTRO_TIME * 0.45);
  return 0;
}
/** 出現の予告・登場の間にカメラを寄せる割合（0..1）と出現位置 */
export function eliteCamera(b) {
  const w = b.ew;
  if (!w || !(w.warnT > 0 || w.introT > 0)) return null;
  const boss = b.boss && b.boss.eliteMon && !b.boss.dead ? b.boss : null;
  const k = w.warnT > 0 ? Math.min(1, (ELITE_WARN_TIME - w.warnT) / 0.9) : Math.min(1, w.introT / 0.8);
  return { x: boss ? boss.x : w.sx, y: boss ? boss.y : w.sy, k };
}

/**
 * プレイヤーの状態異常（強敵・巨大ボスの攻撃）：石化（灰色の殻とひび）・拘束（足元の蔦）・凍結（氷の殻）・
 *   鈍足（足元の青い輪）・毒／呪い（体から立ち上る粒）。b.pst（giantAI の applyPlayerStatus）を見る
 */
export function drawPlayerStatus(Rr, g, b) {
  const st = b.pst, p = b.player;
  if (!st || !p) return;
  const H = 54, cy = p.y - H * 0.45;
  if (st.frozenT > 0) {
    const kind = st.fkind || 'ice';
    if (kind === 'stone') {
      g.fillStyle = 'rgba(150,150,140,0.55)'; g.beginPath(); g.ellipse(p.x, cy, 22, 30, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(60,60,55,0.9)'; g.lineWidth = 1.5; g.beginPath();
      g.moveTo(p.x - 8, cy - 20); g.lineTo(p.x - 2, cy - 6); g.lineTo(p.x - 9, cy + 6); g.moveTo(p.x - 2, cy - 6); g.lineTo(p.x + 9, cy + 2); g.lineTo(p.x + 6, cy + 18);
      g.stroke();
    } else if (kind === 'root') {
      g.strokeStyle = 'rgba(90,200,70,0.95)'; g.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const an = i * TAU / 4 + 0.4;
        g.beginPath(); g.moveTo(p.x + Math.cos(an) * 20, p.y + Math.sin(an) * 7);
        g.quadraticCurveTo(p.x + Math.cos(an) * 4, p.y - 18, p.x + Math.cos(an + 1) * 10, p.y - 30 - (i % 2) * 6);
        g.stroke();
      }
    } else {
      g.fillStyle = 'rgba(170,235,255,0.42)'; g.beginPath(); g.ellipse(p.x, cy, 22, 30, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.5; g.stroke();
    }
  }
  if (st.slowT > 0) {
    g.save(); g.translate(p.x, p.y); g.scale(1, 0.35);
    g.strokeStyle = 'rgba(120,200,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.stroke();
    g.restore();
  }
  if (st.dotT > 0 && !Rr.lowFx) {
    g.fillStyle = st.dotKind === 'curse' ? 'rgba(176,107,255,0.85)' : 'rgba(140,255,80,0.85)';
    for (let i = 0; i < 4; i++) {
      const ph = (Rr.time * 1.2 + i * 0.25) % 1;
      g.globalAlpha = 1 - ph;
      g.beginPath(); g.arc(p.x + Math.sin(i * 2.3 + Rr.time) * 10, cy - ph * 30, 2.5, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
}
