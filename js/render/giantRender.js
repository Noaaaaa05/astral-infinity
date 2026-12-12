// =============================================================
// 巨大ボス（神域討伐）の描画
//   本体：提供アニメーション（assets/battle/boss_animations/{ボスID}_{動作}.webp → manifest の ganim/{ボスID}_{動作}）を
//         動作ごとのコマ数・コマの長さ（motion.json → manifest）でコマ送りする。コマ数はコードに書かない。
//         無い動作は GIANT_ACT_FALLBACK（giantBosses.js）で近い動作に置き換える。
//         画面の大きな面積を占めるので、拡縮したコマを覚えず元の画像から直接描く（端末のメモリを使わない）。
//   予兆：形（扇・直線・円・ドーナツ・弾の軌道）を判定と同じ値で描き、残り時間を「内側から満ちる面」と「縁の時計」で表す。
//   床・弾・登場の魔法陣・討伐の崩壊（死亡 → 消滅）。どれも見た目だけで、判定はエンジン（giantAI.js）が持つ。
// =============================================================
import { GIANT_ACT_FALLBACK, GIANT_BOSSES } from '../data/giantBosses.js';
import { animFrameRect, assetEntry } from './assets.js';
import { rgba } from '../core/util.js';

const TAU = Math.PI * 2;
/** 攻撃の動作で「当たるコマ」が来る位置（動作の長さに対する割合）。予兆の終わり（判定の瞬間）をここに合わせる */
export const HIT_FRAC = 0.55;
/** 足元：ボスの中心（e.y）から下へ e.r × この値 */
export const GIANT_FOOT = 0.55;

/** その動作の素材があるか（manifest） */
function has(id, act) { return !!assetEntry('ganim', id + '_' + act); }
/**
 * 動作名 → 実際に使う素材の動作名（無ければ代わりを順に探す。最後は idle）。
 *   lookup(id, act) で有無を調べる（テストでは manifest を直接渡す）
 */
export function resolveGiantAct(id, act, lookup = has, depth = 0) {
  if (lookup(id, act)) return act;
  if (depth < 3) {
    for (const alt of GIANT_ACT_FALLBACK[act] || []) {
      const r = resolveGiantAct(id, alt, lookup, depth + 1);
      if (r) return r;
    }
  }
  return depth ? null : (lookup(id, 'idle') ? 'idle' : null);
}
/**
 * 動作の経過時間 → コマ番号。
 *   繰り返し（待機・移動）：コマの長さ ms で回す。
 *   1 回だけ（攻撃など）：動作の長さ dur に合わせて伸縮する。hit（判定の瞬間）があれば、
 *   その瞬間に HIT_FRAC の位置のコマ（振り下ろし・噴射）の真ん中が来るよう、前後を別々に伸縮する。
 */
export function giantFrameIndex(n, ms, ga, now) {
  if (n <= 1) return 0;
  const el = Math.max(0, now - ga.start);
  if (ga.loop) return Math.floor(el * 1000 / (ms || 120)) % n;
  const dur = ga.dur > 0 ? ga.dur : n * (ms || 120) / 1000;
  let k;
  // 判定の瞬間を「当たるコマ」の真ん中に置く（前後に半コマずつ余裕。判定が 1 フレーム前後しても当たるコマのまま）
  const hf = (Math.floor(HIT_FRAC * n) + 0.5) / n;
  if (ga.hit > 0 && ga.hit < dur) k = el < ga.hit ? (el / ga.hit) * hf : hf + ((el - ga.hit) / (dur - ga.hit)) * (1 - hf);
  else k = el / dur;
  return Math.min(n - 1, Math.floor(Math.max(0, Math.min(1, k)) * n));
}

/** 左右反転するか：横向きの素材（manifest の face）だけ、ボスの向きに合わせて反転する。正面向きの素材は反転しない */
function faceFlip(face, ent) { return !!ent.face && (face || 1) * ent.face < 0; }
/** 1 コマを足元基準で描く。wpp＝元 1px あたりのワールド単位、flip＝左右反転 */
function blit(g, R, x, footY, wpp, fit, flip) {
  const sc = wpp * (fit ? fit[2] || 1 : 1);
  const dx = (fit ? fit[0] : 0) * wpp, dy = (fit ? fit[1] : 0) * wpp;
  const w = R.sw * sc, h = R.sh * sc;
  const ox = R.ox * sc, oy = R.oy * sc;
  if (flip) {
    g.save(); g.translate(x - dx, footY + dy); g.scale(-1, 1);
    g.drawImage(R.img, R.sx, R.sy, R.sw, R.sh, -ox, -oy, w, h);
    g.restore();
  } else g.drawImage(R.img, R.sx, R.sy, R.sw, R.sh, x + dx - ox, footY + dy - oy, w, h);
}

/** 今のコマ（素材が未読み込みなら待機の 1 コマ目、それも無ければ null） */
function frameOf(id, ga, now) {
  const act = resolveGiantAct(id, ga.act) || 'idle';
  const key = id + '_' + act;
  const ent = assetEntry('ganim', key);
  if (ent) {
    const f = giantFrameIndex(ent.frames || 1, ent.ms, ga, now);
    const R = animFrameRect('ganim', key, f);
    if (R) return { R, ent };
  }
  const e0 = assetEntry('ganim', id + '_idle');
  const R0 = e0 && animFrameRect('ganim', id + '_idle', 0);
  return R0 ? { R: R0, ent: e0 } : null;
}

/**
 * 巨大ボスの本体。影 → オーラ（第二形態・怒り）→ 残像 → 本体 → 被弾の光 → ブレイク・弱点の表示。
 *   素材が無い・素材を使わない設定のときは false（呼び出し側が従来の描き方をする）
 */
export function drawGiant(Rr, g, b, e) {
  if (!Rr.useArt) return false;
  const id = e.bossId, def = GIANT_BOSSES[id];
  if (!def || !e.ga) return false;
  const now = b.t;
  const F = frameOf(id, e.ga, now);
  if (!F) return false;
  const ent = F.ent;
  const wpp = def.size / (ent.bh || 110);
  const footY = e.y + e.r * GIANT_FOOT;
  const flip = faceFlip(e.face, ent);
  const G = e.g || {};
  const low = Rr.lowFx || Rr.lowLoad;
  const H = def.size;
  const a = e.alpha === undefined ? 1 : e.alpha;
  // 影
  Rr.drawSprite(g, Rr.shadow(), e.x, footY - 2, H * 0.45 / 20, 0.9 * a);
  // オーラ：第二形態は属性色、怒りは赤く強く脈打つ
  if (G.phase >= 2 || G.enraged) {
    const pul = 1 + Math.sin(Rr.time * (G.enraged ? 7 : 3.5)) * (G.enraged ? 0.08 : 0.05);
    Rr.drawSprite(g, Rr.glow(G.enraged ? '#ff1a2a' : def.aura, 60), e.x, footY - H * 0.45, H / 95 * pul, G.enraged ? 0.62 : 0.42);
    if (!low) {
      const name = G.enraged ? 'awaken_aura' : 'transcend_awaken';
      Rr.drawFxImage(g, name, e.x, footY - H * 0.42, H * 1.25 * pul, 0, G.enraged ? 0.38 : 0.26);
    }
  }
  // 足元の魔法陣（第二形態以降。属性色で回る）
  if (G.phase >= 2 && !low) {
    g.save(); g.translate(e.x, footY); g.scale(1, 0.38); g.rotate(Rr.time * 0.6);
    g.strokeStyle = rgba(G.enraged ? '#ff3a3a' : def.fx.circle, 0.55); g.lineWidth = 3;
    g.setLineDash([18, 10]); g.beginPath(); g.arc(0, 0, H * 0.52, 0, TAU); g.stroke(); g.setLineDash([]);
    g.restore();
  }
  // 残像：突進中・怒り中の移動
  const fast = (G.act && G.act.dashing) || (G.enraged && Math.hypot(e.vx || 0, e.vy || 0) > 30);
  if (fast && !low) {
    const vx = e.vx || 0, vy = e.vy || 0, sp = Math.hypot(vx, vy) || 1;
    const k = Math.min(60, sp * 0.06);
    for (let i = 2; i >= 1; i--) {
      g.globalAlpha = 0.18 * (3 - i) * a;
      blit(g, F.R, e.x - vx / sp * k * i, footY - vy / sp * k * i, wpp, ent.fit, flip);
    }
    g.globalAlpha = 1;
  }
  // 本体
  g.imageSmoothingEnabled = true;
  if (a < 1) g.globalAlpha = a;
  blit(g, F.R, e.x, footY, wpp, ent.fit, flip);
  // 被弾の光（加算で 1 回重ねる）
  if (e.hitFlash > 0 && !low) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.min(0.55, e.hitFlash * 5) * a;
    blit(g, F.R, e.x, footY, wpp, ent.fit, flip);
    g.globalCompositeOperation = 'source-over';
  }
  g.globalAlpha = 1;
  // ブレイク：頭上を回る星
  const top = footY - H * 0.9;
  if (G.state === 'break') {
    g.fillStyle = '#ffe14d';
    for (let i = 0; i < 5; i++) {
      const an = Rr.time * 4 + i * TAU / 5;
      g.beginPath(); g.arc(e.x + Math.cos(an) * H * 0.22, top + Math.sin(an) * 8, 5, 0, TAU); g.fill();
    }
  }
  // 弱点（コア）露出：体の中心に脈打つ標的
  if (G.coreT > 0) {
    const cy = footY - H * 0.48, R = 22 + Math.sin(Rr.time * 9) * 4;
    Rr.drawSprite(g, Rr.glow('#ffe24a', 40), e.x, cy, R / 26, 0.85);
    g.strokeStyle = 'rgba(255,240,120,0.95)'; g.lineWidth = 3;
    g.beginPath(); g.arc(e.x, cy, R, 0, TAU); g.stroke();
    g.beginPath();
    for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2 + Rr.time; g.moveTo(e.x + Math.cos(an) * R * 0.6, cy + Math.sin(an) * R * 0.6); g.lineTo(e.x + Math.cos(an) * R * 1.5, cy + Math.sin(an) * R * 1.5); }
    g.stroke();
  }
  // 状態異常（凍結・燃焼など）はボスにも表示する（既存の共通表示）
  Rr.drawEnemyStatus(g, b, e, e.r, H, footY);
  return true;
}

/**
 * 討伐後の崩壊：死亡の動作 → 消滅の動作（無ければ薄れる）。属性色の粒が舞い上がって消える。
 *   c＝engine の b.giantCorpse（{ x, y, face, id, t }）
 */
export function drawGiantCorpse(Rr, g, b, c) {
  if (!Rr.useArt) return;
  const def = GIANT_BOSSES[c.id];
  if (!def) return;
  const dEnt = assetEntry('ganim', c.id + '_' + (resolveGiantAct(c.id, 'death') || 'idle'));
  const deathAct = resolveGiantAct(c.id, 'death') || 'idle';
  const despAct = has(c.id, 'despawn') ? 'despawn' : null;
  const dDur = dEnt ? (dEnt.frames || 1) * (dEnt.ms || 120) / 1000 : 1;
  const xEnt = despAct ? assetEntry('ganim', c.id + '_despawn') : null;
  const xDur = xEnt ? Math.min(1.2, (xEnt.frames || 1) * (xEnt.ms || 120) / 1000) : 0.9;
  let act = deathAct, ga, alpha = 1;
  if (c.t < dDur) ga = { act, start: 0, dur: dDur, hit: 0, loop: false };
  else if (despAct) { act = despAct; ga = { act, start: dDur, dur: xDur, hit: 0, loop: false }; alpha = Math.max(0, 1 - Math.max(0, c.t - dDur - xDur * 0.6) / (xDur * 0.5)); }
  else { ga = { act, start: 0, dur: dDur, hit: 0, loop: false }; alpha = Math.max(0, 1 - (c.t - dDur) / xDur); }
  if (alpha <= 0) return;
  const key = c.id + '_' + act, ent = assetEntry('ganim', key);
  if (!ent) return;
  const f = giantFrameIndex(ent.frames || 1, ent.ms, ga, c.t);
  const R = animFrameRect('ganim', key, f);
  if (!R) return;
  const footY = c.y + (c.r || 60) * GIANT_FOOT;
  const wpp = def.size / (ent.bh || 110);
  const flip = faceFlip(c.face, ent);
  Rr.drawSprite(g, Rr.shadow(), c.x, footY - 2, def.size * 0.45 / 20, 0.9 * alpha);
  g.globalAlpha = alpha;
  blit(g, R, c.x, footY, wpp, ent.fit, flip);
  // 消えはじめは属性色で光る
  const dis = Math.max(0, Math.min(1, (c.t - dDur * 0.6) / (dDur * 0.6 + xDur)));
  if (dis > 0 && !Rr.lowFx) {
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * dis * 0.45;
    blit(g, R, c.x, footY, wpp, ent.fit, flip);
    g.globalCompositeOperation = 'source-over';
  }
  g.globalAlpha = 1;
  // 属性の粒（崩壊）：時間から決まる位置（毎フレーム配列を作らない）
  if (c.t > dDur * 0.4) {
    const n = Rr.lowFx ? 10 : 26, cols = def.fx.dissolve;
    for (let i = 0; i < n; i++) {
      const life = 1.4, ph = ((c.t * 0.9 + i * 0.137) % life) / life;
      const sx = c.x + Math.sin(i * 12.9898) * def.size * 0.35;
      const sy = footY - def.size * (0.15 + ((i * 7.31) % 1) * 0.7) - ph * 90;
      g.globalAlpha = (1 - ph) * alpha * 0.9;
      g.fillStyle = cols[i % cols.length];
      const s = 3 + (i % 3) * 2;
      g.fillRect(sx - s / 2 + Math.sin(c.t * 3 + i) * 6, sy - s / 2, s, s);
    }
    g.globalAlpha = 1;
  }
}

/** 床（燃える地面・凍った地面・毒沼…）：残り時間で薄くなる。素材のエフェクトを床の大きさで敷く */
export const FLOOR_ART = { fire: 'fire_burst', lava: 'lava_eruption', ice: 'area_freeze', poison: 'poison_pool', curse: 'curse', time: 'time_stop', void: 'gravity_field', water: 'water_wave' };
export function drawGiantFloors(Rr, g, b) {
  const F = b.gw && b.gw.floors;
  if (!F || !F.length) return;
  for (const f of F) {
    if (!Rr.inView(f.x, f.y, f.r)) continue;
    const a = Math.min(1, f.t * 3) * Math.min(1, (f.life - f.t) * 1.5);
    const warm = f.t < 0.35; // 置かれた直後（まだ当たらない）は薄い
    g.save(); g.translate(f.x, f.y); g.scale(1, 0.55);
    const gr = g.createRadialGradient(0, 0, f.r * 0.2, 0, 0, f.r);
    gr.addColorStop(0, rgba(f.color, (warm ? 0.18 : 0.42) * a)); gr.addColorStop(1, rgba(f.color, 0.05 * a));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, f.r, 0, TAU); g.fill();
    g.strokeStyle = rgba(f.color, 0.7 * a); g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, f.r, 0, TAU); g.stroke();
    g.restore();
    if (!Rr.lowFx && FLOOR_ART[f.kind]) Rr.drawFxImage(g, FLOOR_ART[f.kind], f.x, f.y - f.r * 0.2, f.r * 1.7, 0, a * 0.55);
  }
}

/**
 * 巨大ボスの攻撃予兆。判定（engine.inTelegraph）と同じ形・大きさで描く。
 *   予兆中：薄い面＋内側から満ちる面（満ちきった瞬間に当たる）＋縁を一周する残り時間の弧。最後の 0.2 秒は白く点滅。
 *   持続（active）中：濃い面（入ると当たる）。順番待ち（delay）：点線の輪郭だけ。遅れて爆発（echo）：水色の点線。
 *   弾の軌道（path）：弾が通る帯（当たるのは弾そのもの）。
 */
export function drawGiantTelegraph(Rr, g, t) {
  const col = t.color;
  if (t.t < 0) { // 順番待ち
    if (t.t < -1.6) return;
    g.save(); g.translate(t.x, t.y);
    g.setLineDash([10, 8]); g.strokeStyle = rgba(col, 0.32); g.lineWidth = 2;
    shapePath(g, t); g.stroke(); g.setLineDash([]);
    g.restore();
    return;
  }
  if (t.shape === 'path') { drawPath(Rr, g, t); return; }
  const warnK = Math.min(1, t.t / t.warn);
  const active = t.t >= t.warn;
  const rem = Math.max(0, t.warn - t.t);
  const final = !active && rem < 0.22;
  const echo = !!t.echo;
  g.save(); g.translate(t.x, t.y);
  if (active) {
    g.fillStyle = rgba(col, 0.42); shapePath(g, t); g.fill('evenodd');
    g.strokeStyle = rgba('#ffffff', 0.7); g.lineWidth = 2.5; shapePath(g, t); g.stroke();
    g.restore();
    return;
  }
  // 面：全体（薄い）＋満ちる面
  g.fillStyle = rgba(col, 0.16); shapePath(g, t); g.fill('evenodd');
  g.fillStyle = rgba(col, 0.3); fillPath(g, t, warnK); g.fill('evenodd');
  // 縁
  const blink = final ? (Math.floor(Rr.time * 30) % 2 ? 1 : 0.4) : 0.65 + 0.35 * Math.sin(Rr.time * 10);
  g.strokeStyle = final ? rgba('#ffffff', blink) : rgba(col, blink); g.lineWidth = final ? 4 : 2.5;
  if (echo) g.setLineDash([12, 8]);
  shapePath(g, t); g.stroke();
  g.setLineDash([]);
  // 残り時間の弧（縁を一周して消えていく）
  clockArc(g, t, 1 - warnK);
  g.restore();
}
/** 形の輪郭（原点＝予兆の中心） */
function shapePath(g, t) {
  g.beginPath();
  if (t.shape === 'circle') g.arc(0, 0, t.r, 0, TAU);
  else if (t.shape === 'ring') { g.arc(0, 0, t.r2, 0, TAU); g.moveTo(t.r1, 0); g.arc(0, 0, t.r1, 0, TAU, true); }
  else if (t.shape === 'rect') {
    const c = Math.cos(t.ang), s = Math.sin(t.ang), hw = t.w / 2;
    g.moveTo(-s * -hw, c * -hw); g.lineTo(c * t.len + s * hw, s * t.len - c * hw);
    g.lineTo(c * t.len - s * hw, s * t.len + c * hw); g.lineTo(-s * hw, c * hw); g.closePath();
  } else if (t.shape === 'cone') { g.moveTo(0, 0); g.arc(0, 0, t.r, t.ang - t.half, t.ang + t.half); g.closePath(); }
  else if (t.shape === 'cross') crossPath(g, t.ang || 0, t.len, t.w / 2);
}
/** 十字の輪郭（2 本の帯の和。12 角形 1 つなので塗りの規則に関係なく中心が抜けない）。L＝中心から腕の先、hw＝帯の幅の半分 */
function crossPath(g, ang, L, hw) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const P = [hw, -hw, L, -hw, L, hw, hw, hw, hw, L, -hw, L, -hw, hw, -L, hw, -L, -hw, -hw, -hw, -hw, -L, hw, -L];
  for (let i = 0; i < P.length; i += 2) {
    const x = P[i] * c - P[i + 1] * s, y = P[i] * s + P[i + 1] * c;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.closePath();
}
/** 満ちる面：円は中心から、ドーナツは外から内へ、直線は根元から先へ、扇は根元から外へ */
function fillPath(g, t, k) {
  g.beginPath();
  if (t.shape === 'circle') g.arc(0, 0, Math.max(0.1, t.r * k), 0, TAU);
  else if (t.shape === 'ring') { const r = t.r2 - (t.r2 - t.r1) * k; g.arc(0, 0, t.r2, 0, TAU); g.moveTo(Math.max(t.r1, r), 0); g.arc(0, 0, Math.max(t.r1, r), 0, TAU, true); }
  else if (t.shape === 'rect') {
    const L = t.len * k, c = Math.cos(t.ang), s = Math.sin(t.ang), hw = t.w / 2;
    g.moveTo(s * hw, -c * hw); g.lineTo(c * L + s * hw, s * L - c * hw);
    g.lineTo(c * L - s * hw, s * L + c * hw); g.lineTo(-s * hw, c * hw); g.closePath();
  } else if (t.shape === 'cone') { g.moveTo(0, 0); g.arc(0, 0, Math.max(0.1, t.r * k), t.ang - t.half, t.ang + t.half); g.closePath(); }
  else if (t.shape === 'cross') crossPath(g, t.ang || 0, Math.max(t.w / 2, t.len * k), t.w / 2); // 中心から腕の先へ
}
/** 残り時間：外縁に沿った白い弧（残りの割合 rem だけ残る） */
function clockArc(g, t, rem) {
  if (rem <= 0.01) return;
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath();
  if (t.shape === 'circle') g.arc(0, 0, t.r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * rem);
  else if (t.shape === 'ring') g.arc(0, 0, t.r2 + 6, -Math.PI / 2, -Math.PI / 2 + TAU * rem);
  else if (t.shape === 'cone') g.arc(0, 0, t.r + 8, t.ang - t.half, t.ang - t.half + t.half * 2 * rem);
  else if (t.shape === 'rect') { // 先端の外側に、残り時間の長さの棒
    const c = Math.cos(t.ang), s = Math.sin(t.ang), hw = t.w / 2 + 8;
    g.moveTo(s * hw, -c * hw); g.lineTo(c * t.len * rem + s * hw, s * t.len * rem - c * hw);
    g.moveTo(-s * hw, c * hw); g.lineTo(c * t.len * rem - s * hw, s * t.len * rem + c * hw);
  } else if (t.shape === 'cross') { // 4 本の腕の片側に、残り時間の長さの棒
    const hw = t.w / 2 + 7;
    for (let i = 0; i < 4; i++) {
      const an = (t.ang || 0) + i * Math.PI / 2, c = Math.cos(an), s = Math.sin(an);
      g.moveTo(c * hw + s * hw, s * hw - c * hw); g.lineTo(c * (hw + (t.len - hw) * rem) + s * hw, s * (hw + (t.len - hw) * rem) - c * hw);
    }
  }
  g.stroke(); g.lineCap = 'butt';
}
/** 弾の軌道の帯：弾が通る道と、いまの位置より先だけを描く（通り過ぎた部分は消える） */
function drawPath(Rr, g, t) {
  const P = t.pts;
  if (!P || P.length < 2) return;
  const fade = t.t > t.warn ? Math.max(0, 1 - (t.t - t.warn) / Math.max(0.2, t.active || 0.5)) : 1;
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = rgba(t.color, 0.16 * fade); g.lineWidth = t.w;
  g.beginPath(); g.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length; i += 2) g.lineTo(P[i][0], P[i][1]);
  g.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
  g.stroke();
  g.strokeStyle = rgba(t.color, 0.55 * fade); g.lineWidth = 2; g.setLineDash([10, 10]); g.lineDashOffset = -Rr.time * 60;
  g.stroke(); g.setLineDash([]);
  g.restore();
}

/** 巨大ボスの弾：種類ごとの提供エフェクト（無ければ光る玉） */
export const BULLET_ART = { orb: null, holy: 'light_ball', water: 'water_ball', poison: 'poison_ball', soul: 'dark_ball', fire: 'fireball', lava: 'fireball', void: 'dark_ball', star: 'lightning_ball', planet: 'water_ball' };
export function drawGiantBullet(Rr, g, bl) {
  const k = bl.kind;
  if (k === 'feather') { // 羽根：進む向きに細長く
    const an = Math.atan2(bl.vy || 0, bl.vx || 1);
    g.save(); g.translate(bl.x, bl.y); g.rotate(an);
    g.fillStyle = rgba(bl.color, 0.95); g.beginPath(); g.ellipse(0, 0, bl.r * 2.2, bl.r * 0.7, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-bl.r * 2, 0); g.lineTo(bl.r * 2, 0); g.stroke();
    g.restore();
    return;
  }
  const art = BULLET_ART[k];
  Rr.drawSprite(g, Rr.glow(bl.color, 20), bl.x, bl.y, bl.r / 11, 0.75);
  if (art && Rr.useArt && Rr.drawFxImage(g, art, bl.x, bl.y, bl.r * (k === 'planet' ? 3 : 3.4), k === 'void' || k === 'star' ? Rr.time * 4 : 0, 1)) {
    if (k === 'planet') { g.strokeStyle = 'rgba(255,230,160,0.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(bl.x, bl.y, bl.r * 1.7, bl.r * 0.5, -0.4, 0, TAU); g.stroke(); }
    return;
  }
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(bl.x, bl.y, bl.r * 0.55, 0, TAU); g.fill();
  g.strokeStyle = rgba(bl.color, 0.95); g.lineWidth = 3; g.beginPath(); g.arc(bl.x, bl.y, bl.r * 0.85, 0, TAU); g.stroke();
}

/**
 * 登場（WARNING → 出現）の間の地面：出現位置の魔法陣と、属性の粒が渦を巻いて集まる。
 *   w＝b.gw。warnT（WARNING の残り）と introT（出現演出の残り）を見る
 */
export function drawGiantIntro(Rr, g, b) {
  const w = b.gw;
  if (!w || !(w.warnT > 0 || w.introT > 0) || !w.warnBoss) return;
  const def = GIANT_BOSSES[w.warnBoss];
  if (!def) return;
  const boss = b.enemies.find((e) => e.giant && !e.dead);
  const p = b.player;
  const x = boss ? boss.x : p.x, y = boss ? boss.y + boss.r * GIANT_FOOT : p.y - 290 + def.r * GIANT_FOOT;
  const total = 2.6;
  const k = w.warnT > 0 ? 1 - w.warnT / total : 1;
  const fade = w.warnT > 0 ? Math.min(1, k * 2) : Math.min(1, w.introT / 0.8);
  const R = def.size * 0.75 * (0.4 + 0.6 * Math.min(1, k * 1.5));
  if (Rr.useArt && Rr.drawFxBox(g, 'boss_circle', x, y, R * 2, R * 0.9, 0, 0.8 * fade, 0.5)) { /* 素材の魔法陣 */ }
  else {
    g.save(); g.translate(x, y); g.scale(1, 0.42); g.rotate(Rr.time * 0.8);
    g.strokeStyle = rgba(def.fx.circle, 0.8 * fade); g.lineWidth = 4;
    g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
    g.setLineDash([16, 10]); g.beginPath(); g.arc(0, 0, R * 0.75, 0, TAU); g.stroke(); g.setLineDash([]);
    g.restore();
  }
  // 属性の粒：外から中心へ渦を巻いて集まる（時間で位置が決まる）
  const n = Rr.lowFx ? 12 : 30, cols = def.fx.dissolve;
  for (let i = 0; i < n; i++) {
    const ph = ((Rr.time * 0.7 + i / n) % 1);
    const an = i * 2.39996 + ph * 3;
    const rr = R * 1.6 * (1 - ph);
    g.globalAlpha = fade * Math.min(1, ph * 3) * 0.9;
    g.fillStyle = cols[i % cols.length];
    g.fillRect(x + Math.cos(an) * rr - 2, y - 30 + Math.sin(an) * rr * 0.45 - ph * 60 - 2, 4, 4);
  }
  g.globalAlpha = 1;
}
/** 登場中の画面の暗転（スクリーン座標）。WARNING の間は暗く、出現の瞬間から明るく戻る */
export function giantDarken(b) {
  const w = b.gw;
  if (!w) return 0;
  if (w.warnT > 0) return Math.min(0.55, (2.6 - w.warnT) * 0.5);
  if (w.introT > 0) return Math.min(0.55, w.introT / 1.2 * 0.55);
  return 0;
}
