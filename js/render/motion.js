// =============================================================
// 静止画用の仮アニメーション（独立モジュール）
//   提供素材は 1 枚絵なので、拡大縮小・傾き・移動・点滅・残像で動きを付ける。
//   正式なスプライトシート（banim/manim）が追加されたら renderer がそちらを優先し、
//   ここでは「コマを変形しない」軽い動き（被弾の点滅・死亡時のフェードなど）だけを使う（formalPose・monsterPose）。
//
//   見た目の大きさ（VIS）は当たり判定（engine の r）とは別に管理する。
//   pose = { sx, sy, rot, dx, dy, alpha, flash, tint, tintA, after }
//     sx/sy … 横・縦の倍率（足元基準）  rot … 傾き（ラジアン、足元基準）
//     dx/dy … ずれ（ワールド単位）     flash … 白フラッシュ 0..1   after … 残像を出す
// =============================================================

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (k) => 1 - (1 - k) * (1 - k);

export function basePose() { return { sx: 1, sy: 1, rot: 0, dx: 0, dy: 0, alpha: 1, flash: 0, tint: null, tintA: 0, after: false }; }

// ------------------------------------------------------------
// 見た目の大きさ（ワールド単位。画面の横幅はおよそ 470）
// ------------------------------------------------------------
/** 主人公の表示の高さ（画像は武器込み）。判定半径 14 とは独立 */
export const HERO_VIS_H = 78;

/**
 * 通常モンスター：size＝画像の長辺、foot＝判定の中心から足元までの距離（r に対する比）、
 * move＝動き方（blob 跳ねる / fly 浮遊 / walk 歩く / beast 四足 / heavy 重量級 / ghost 漂う）
 */
export const ENEMY_VIS = {
  slime: { size: 42, foot: 0.75, move: 'blob' },
  bat: { size: 50, foot: 0, move: 'fly' },
  goblin: { size: 54, foot: 0.8, move: 'walk' },
  mushroom: { size: 54, foot: 0.8, move: 'walk' },
  boar: { size: 66, foot: 0.7, move: 'beast' },
  archer: { size: 58, foot: 0.85, move: 'walk' },
  wisp: { size: 50, foot: 0, move: 'ghost' },
  treant: { size: 98, foot: 0.75, move: 'heavy' },
  bomber: { size: 48, foot: 0.7, move: 'beast' },
  caster: { size: 58, foot: 0.85, move: 'walk' },
  jelly: { size: 60, foot: 0, move: 'ghost' },
  slimelet: { size: 32, foot: 0.75, move: 'blob' },
  wolf: { size: 62, foot: 0.75, move: 'beast' },
  goldgob: { size: 58, foot: 0.8, move: 'walk' },
  minislime: { size: 38, foot: 0.75, move: 'blob' },
  thornbat: { size: 52, foot: 0, move: 'fly' },
};
const DEFAULT_ENEMY_VIS = { size: 50, foot: 0.75, move: 'walk' };
/** エリート：通常の 1.35 倍（判定は engine 側で 1.5 倍） */
export const ELITE_VIS_MUL = 1.35;
/** ボス：画面を覆わず、プレイヤーが隠れない大きさ（画面幅のおよそ 3〜4 割） */
export const BOSS_VIS = {
  kingSlime: { size: 150, foot: 0.7, move: 'blob' },
  wolfKing: { size: 160, foot: 0.75, move: 'beast' },
  treeKing: { size: 190, foot: 0.7, move: 'heavy' },
  witch: { size: 120, foot: 0.75, move: 'ghost' },
  mimic: { size: 120, foot: 0.75, move: 'blob' },
};
/** 将来用：巨大ボス・隠しボスの標準の大きさ */
export const GIANT_VIS = { size: 200, foot: 0.7, move: 'heavy' };
export const HIDDEN_VIS = { size: 230, foot: 0.6, move: 'ghost' };

export function enemyVis(e) {
  if (e.boss) return BOSS_VIS[e.bossId] || GIANT_VIS;
  const v = ENEMY_VIS[e.type] || DEFAULT_ENEMY_VIS;
  return e.elite ? { size: v.size * ELITE_VIS_MUL, foot: v.foot, move: v.move } : v;
}

// ------------------------------------------------------------
// 主人公
// ------------------------------------------------------------
/**
 * anim … renderer.heroAnim の結果（idle/run/attack/combo/cast/summon/ult/dash/hurt/death/victory）
 * k    … その動作の進み具合 0..1（ループ系は無視）
 * t    … 経過時間（秒）
 * formal … 正式アニメーションのコマを使っている（変形を控える）
 */
export function heroPose(anim, k, t, formal, out = basePose()) {
  if (formal) return formalPose(anim, k, out);
  const P = out;
  P.sx = 1; P.sy = 1; P.rot = 0; P.dx = 0; P.dy = 0; P.alpha = 1; P.flash = 0; P.tint = null; P.tintA = 0; P.after = false;
  const soft = formal ? 0 : 1;
  switch (anim) {
    case 'idle': { // 呼吸
      const b = Math.sin(t * 2.6);
      P.sy = 1 + b * 0.022 * soft; P.sx = 1 - b * 0.012 * soft;
      break;
    }
    case 'run': case 'walk': { // 歩行の上下動と前傾
      const ph = t * 11;
      const s = Math.abs(Math.sin(ph));
      P.dy = -s * 3.2;
      P.rot = 0.07 * soft + Math.sin(ph * 2) * 0.025 * soft;
      P.sy = 1 - (1 - s) * 0.035 * soft; P.sx = 1 + (1 - s) * 0.02 * soft;
      break;
    }
    case 'attack': case 'combo': { // 踏み込み → 振り抜き → 反動
      const dir = anim === 'combo' ? -1 : 1;
      if (k < 0.25) { const q = k / 0.25; P.dx = -2.5 * q; P.rot = -0.1 * q * dir * soft; P.sy = 1 - 0.03 * q * soft; }
      else if (k < 0.55) { const q = easeOut((k - 0.25) / 0.3); P.dx = -2.5 + 9 * q; P.rot = (-0.1 + 0.26 * q) * dir * soft; P.sx = 1 + 0.05 * q * soft; P.sy = 1 - 0.02 * soft; }
      else { const q = (k - 0.55) / 0.45; P.dx = 6.5 * (1 - q); P.rot = 0.16 * (1 - q) * dir * soft; P.sx = 1 + 0.05 * (1 - q) * soft; }
      break;
    }
    case 'cast': case 'summon': { // 浮き上がり
      const q = Math.sin(clamp01(k) * Math.PI);
      P.dy = -5 * q; P.sy = 1 + 0.05 * q * soft; P.sx = 1 - 0.02 * q * soft;
      break;
    }
    case 'ult': case 'awaken': { // 力をためて膨らむ
      const q = Math.sin(clamp01(k) * Math.PI);
      P.sx = 1 + 0.08 * q * soft; P.sy = 1 + 0.1 * q * soft; P.dy = -4 * q; P.flash = 0.35 * q;
      break;
    }
    case 'dash': case 'dodge': // 伸びて前傾、残像
      P.sx = 1 + 0.12 * soft; P.sy = 1 - 0.07 * soft; P.rot = 0.2 * soft; P.dy = -2; P.after = true; P.alpha = 0.92;
      break;
    case 'hurt': // のけぞり＋白フラッシュ
      P.dx = -4 * (1 - k); P.rot = -0.14 * (1 - k) * soft; P.flash = 0.85 * (1 - k); P.sy = 1 - 0.04 * (1 - k) * soft;
      break;
    case 'death': { // 倒れて消える
      const q = clamp01(k);
      P.rot = -1.35 * easeOut(Math.min(1, q * 1.6)) * soft; P.dy = 3 * q; P.sy = 1 - 0.1 * q * soft;
      P.alpha = 1 - q * q; P.tint = '#1a1030'; P.tintA = 0.5 * q;
      break;
    }
    case 'victory': { // 跳ねる
      const s = Math.abs(Math.sin(t * 5));
      P.dy = -s * 7; P.sy = 1 + s * 0.04 * soft; P.sx = 1 - s * 0.02 * soft;
      break;
    }
    default: break;
  }
  return P;
}

/**
 * 正式アニメーション（コマ送り）のとき：コマそのものに動きが描かれているので、伸縮・傾き・ずれは一切加えない。
 * 足すのは画像を変形しない合図だけ（被弾の短い白フラッシュ、回避・ダッシュの残像、死亡時のわずかな暗転）。
 */
export function formalPose(anim, k, out = basePose()) {
  const P = out;
  P.sx = 1; P.sy = 1; P.rot = 0; P.dx = 0; P.dy = 0; P.alpha = 1; P.flash = 0; P.tint = null; P.tintA = 0; P.after = false;
  if (anim === 'hurt') P.flash = 0.6 * Math.max(0, 1 - k * 2.2);
  else if (anim === 'dash' || anim === 'dodge') P.after = k < 0.55;
  else if (anim === 'death') { P.tint = '#1a1030'; P.tintA = 0.3 * clamp01(k); }
  return P;
}

// ------------------------------------------------------------
// モンスター・ボス
// ------------------------------------------------------------
/**
 * e … engine の敵。t … 時間（時間停止中は止める）。vis … enemyVis(e)
 * 動き方ごとの待機・移動、攻撃予備動作（突進の溜め・自爆の膨張・詠唱）、被弾、ボスの激昂を表現する。
 */
export function enemyPose(e, t, vis, out = basePose()) {
  const P = out;
  P.sx = 1; P.sy = 1; P.rot = 0; P.dx = 0; P.dy = 0; P.alpha = e.alpha === undefined ? 1 : e.alpha; P.flash = 0; P.tint = null; P.tintA = 0; P.after = false;
  const ph = t + (e.phase || 0);
  switch (vis.move) {
    case 'blob': { // 伸び縮みしながら跳ねる
      const s = Math.sin(ph * 6);
      P.sy = 1 + s * 0.08; P.sx = 1 - s * 0.06; P.dy = -Math.max(0, s) * 3;
      break;
    }
    case 'fly': { // 羽ばたき（縦に縮む）と上下
      P.dy = Math.sin(ph * 4) * 4 - 10; P.sy = 1 - Math.abs(Math.sin(ph * 12)) * 0.12; P.rot = Math.sin(ph * 2.3) * 0.08;
      break;
    }
    case 'ghost': // ゆらゆら漂う
      P.dy = Math.sin(ph * 2.6) * 5 - 8; P.rot = Math.sin(ph * 1.7) * 0.06; P.sx = 1 + Math.sin(ph * 3.1) * 0.03;
      break;
    case 'beast': { // 四足の歩調
      const s = Math.abs(Math.sin(ph * 9));
      P.dy = -s * 2.2; P.rot = Math.sin(ph * 9) * 0.035; P.sy = 1 - (1 - s) * 0.03;
      break;
    }
    case 'heavy': { // 重い足取り・呼吸
      const s = Math.sin(ph * 2.2);
      P.sy = 1 + s * 0.025; P.sx = 1 - s * 0.012; P.rot = Math.sin(ph * 1.1) * 0.025;
      break;
    }
    default: { // walk
      const s = Math.abs(Math.sin(ph * 8));
      P.dy = -s * 2.4; P.rot = Math.sin(ph * 8) * 0.05;
      break;
    }
  }
  // 行動の予備動作
  const st = e.state;
  if (st === 'aim') { P.sx *= 1.06; P.sy *= 0.94; P.rot += -0.12; P.dx += (Math.random() - 0.5) * 2.5; } // 突進の溜め
  else if (st === 'dash' || st === 'charge') { P.sx *= 1.12; P.sy *= 0.92; P.rot += 0.18; P.after = true; }
  else if (st === 'fuse') { const b = Math.floor(t * 14) % 2; P.sx *= 1.12; P.sy *= 1.12; P.tint = '#ff3020'; P.tintA = b ? 0.55 : 0.15; P.dx += (Math.random() - 0.5) * 3; }
  else if (st === 'cast') { P.dy -= 4; P.tint = '#c08aff'; P.tintA = 0.25 + Math.sin(t * 16) * 0.1; }
  if (e.shake) P.dx += (Math.random() - 0.5) * 3;
  // 被弾
  if (e.hitFlash > 0) { const q = Math.min(1, e.hitFlash / 0.12); P.flash = Math.max(P.flash, 0.8 * q); P.sx *= 1 + 0.06 * q; P.sy *= 1 - 0.06 * q; }
  // 状態異常の色
  if (e.frozenT > 0) { P.tint = '#9fe8ff'; P.tintA = Math.max(P.tintA, 0.45); P.dy = Math.max(P.dy, -1); P.rot *= 0.2; P.sx = 1; P.sy = 1; }
  // ボス：浮遊感・激昂
  if (e.boss) {
    P.dy -= e.jump || 0;
    if (e.enter > 0) { const q = Math.min(1, e.enter / 1.2); P.alpha *= 1 - q * 0.9; P.dy -= q * 40; P.sx *= 1 - q * 0.3; P.sy *= 1 + q * 0.3; P.flash = Math.max(P.flash, q * 0.6); }
    if (e.phaseIdx > 0) { P.tint = P.tint || '#ff2a2a'; P.tintA = Math.max(P.tintA, 0.16 + Math.sin(t * 7) * 0.1); P.dx += Math.sin(t * 31) * 0.8; }
  }
  return P;
}

/**
 * モンスターの正式アニメーション（コマ送り）のとき：動きはコマに描かれているので、伸縮・傾きは加えない。
 * 足すのは画像を変形しない合図だけ：浮いている敵のゆっくりした上下（位置だけ）、突進の残像、突進の溜めの震え（位置だけ）、
 * 自爆前の赤い点滅（ゲームの予兆）、被弾の短い白フラッシュ、凍結の色。
 */
export function monsterPose(e, t, vis, out = basePose()) {
  const P = out;
  P.sx = 1; P.sy = 1; P.rot = 0; P.dx = 0; P.dy = 0; P.alpha = e.alpha === undefined ? 1 : e.alpha; P.flash = 0; P.tint = null; P.tintA = 0; P.after = false;
  if (vis.foot === 0) P.dy = Math.sin((t + (e.phase || 0)) * 2.4) * 2.2 - 2;
  if (e.state === 'dash') P.after = true;
  if (e.shake) P.dx = (Math.random() - 0.5) * 2;
  if (e.state === 'fuse') { P.tint = '#ff3020'; P.tintA = Math.floor(t * 14) % 2 ? 0.42 : 0.1; }
  if (e.hitFlash > 0) P.flash = 0.6 * Math.min(1, e.hitFlash / 0.08);
  if (e.frozenT > 0) { P.tint = '#9fe8ff'; P.tintA = 0.45; P.dy = 0; P.dx = 0; }
  return P;
}

/** 撃破時の消滅（k＝0..1）：白く光って縮みながら消える */
export function defeatPose(k, out = basePose()) {
  const P = out;
  const q = clamp01(k);
  P.sx = 1 + 0.25 * q; P.sy = 1 - 0.55 * q; P.rot = 0; P.dx = 0; P.dy = 0;
  P.alpha = 1 - q; P.flash = 1 - q * 0.5; P.tint = null; P.tintA = 0; P.after = false;
  return P;
}

export { TAU };
