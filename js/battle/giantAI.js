// =============================================================
// 巨大ボス（神域討伐）の AI・専用攻撃・形態変化・ブレイク・状態異常
//   データは js/data/giantBosses.js。既存のボス（bossAI.js）とは別の仕組みで、既存ボスの動きは変えない。
//
//   状態：warn（WARNING 表示中・まだ出現していない）→ enter（登場演出。無敵・攻撃しない）→
//         idle（移動して次の攻撃を選ぶ）→ windup（予兆）→ active（判定）→ recovery（硬直）→ idle …
//         trans（第二形態・怒りへの移行。無敵・攻撃しない・プレイヤーも無敵）/ break（ブレイク。動けない・被ダメージ増加）/ dead
//
//   公平さの決まり（tests/giant.test.mjs で全攻撃を確かめる）
//     ・判定は必ず予兆（telegraph）と同じ形・同じ座標。予兆が出ている間はダメージを与えない（判定は予兆の終わり〜active の間だけ）
//     ・位置は予兆を出した瞬間に固定（追尾型は予兆の最初の 50% だけ追い、以後は固定）
//     ・予兆の時間は「予兆の中心に立っていても、歩いて（移動速度 150）範囲の外へ出られる時間」の 1.1 倍より短くしない
//       （怒りで速くなっても）。弾は弾の軌道そのものを予兆として描く（曲がる弾も同じ軌道）
//     ・引き寄せは範囲の外にいるときだけ・移動速度の 45% まで。凍結は 0.6 秒まで（その間は無敵）・4 秒は再び凍結しない
//     ・床・毒・呪いの継続ダメージでは倒れない（HP 1 で止まる）
//     ・形態変化・怒りの演出中は、予兆・敵弾・床を消し、プレイヤーを無敵にする。それぞれ 1 回だけ
//     ・倒したら、予兆・敵弾・床・予約していた攻撃・召喚した敵をすべて消す（死亡後に攻撃・召喚しない）
// =============================================================
import {
  GIANT_BOSSES, GEO, PHASE2_AT, ENRAGE_AT, ATTACK_GAP, WINDUP_MIN, PULL_MAX, FREEZE_MAX, FREEZE_IMMUNE,
} from '../data/giantBosses.js';

const TAU = Math.PI * 2;
/** 判定の計算に使う移動速度（基本値）とプレイヤーの半径（engine の player.r 14 − 判定の余白 4） */
export const BASE_MOVE = 150;
export const PR = 10;
/** 登場演出の長さ（秒）。WARNING の表示は WARN_TIME */
export const INTRO_TIME = 3.2;
export const WARN_TIME = 2.6;
/** ブレイク：最大 HP の何割を与えると崩れるか（硬直中の攻撃は 2 倍たまる）・崩れている秒数・被ダメージ倍率・次にたまり始めるまで */
export const BREAK_AT = 0.075;
export const BREAK_TIME = 3.0;
export const BREAK_MUL = 1.3;
export const BREAK_LOCK = 10;
/** 弱点（コア）露出中の被ダメージ倍率 */
export const CORE_MUL = 1.5;
/** 弾の予兆：軌道を何秒ごとの点で描くか（弾はこの点の列の上を動く＝予兆と同じ軌道） */
export const PATH_DT = 1 / 30;
const COL = { tele: '#ff3d3d', ult: '#ff2a7a', lane: '#ffb03a', summon: '#c07aff' };

export function isGiant(id) { return !!GIANT_BOSSES[id]; }

// ------------------------------------------------------------
// 攻撃の大きさ（予兆と判定の両方に使う）
// ------------------------------------------------------------
/** 攻撃の判定の大きさ（ゲーム座標）。phase … 1/2、p2 の geoMul を反映 */
export function attackGeo(a, phase = 1) {
  const g = a.geo;
  const p2 = phase >= 2 && a.p2 ? a.p2 : {};
  const k = GEO * (a.geoMul || 1) * (p2.geoMul || 1);
  switch (a.shape) {
    case 'cone': return { r: g.radius * k, half: g.angle_deg / 2 * Math.PI / 180 };
    case 'line': return { len: g.length * k, w: g.width * GEO * (a.widthMul || 1) };
    case 'circle': return { r: g.radius * k };
    case 'ring': return { r1: g.inner_radius * k, r2: g.outer_radius * k };
    case 'multi_circle': return { n: g.count, r: g.radius * GEO, spacing: g.spacing * GEO };
    case 'projectile': {
      const n = phase >= 2 && p2.count ? p2.count : g.count;
      return { n, speed: g.speed * GEO, r: (a.bullet && a.bullet.r) || g.radius, spread: g.spread_deg * Math.PI / 180, life: 2.2 };
    }
    case 'summon': return { n: phase >= 2 && p2.count ? p2.count : g.count, max: g.max_alive, r: g.radius * GEO };
  }
  return {};
}
/** その形の予兆の中心に立っていた場合に、歩いて範囲の外へ出るのにかかる時間（秒）。e の半径も使う */
export function escapeTime(shape, geo, at, bossR = 60) {
  const v = BASE_MOVE;
  switch (shape) {
    case 'cone': { const s = Math.sin(geo.half); return (geo.r * s / (1 + s) + PR) / v; }
    case 'line': return (geo.w / 2 + PR) / v;
    case 'circle': return (geo.r + PR - (at === 'self' ? bossR * 0.5 : 0)) / v;
    case 'ring': return ((geo.r2 - geo.r1) / 2 + PR) / v;
    case 'multi_circle': case 'summon': return (geo.r + PR) / v;
    case 'projectile': return (geo.r + PR) / v;
  }
  return 0.5;
}
/**
 * 予兆の時間：形態で短くなる（第二形態 ×0.95・怒り ×0.85）が、WINDUP_MIN と「歩いて逃げられる時間 × 1.1 ＋ 0.05 秒」より短くしない。
 *   範囲がとても広い必殺技は、プロファイルの予兆（提案値）より長くしてでも必ず歩いて逃げられるようにする（回避不能を作らない）
 */
export function warnTime(base, phaseIdx, esc) {
  const mul = [1, 0.95, 0.85][phaseIdx] || 1;
  const floor = Math.max(WINDUP_MIN, esc * 1.1 + 0.05);
  return Math.max(floor, base * mul);
}

// ------------------------------------------------------------
// 生成
// ------------------------------------------------------------
export function createGiantEntity(b, e, id) {
  const def = GIANT_BOSSES[id];
  e.boss = true; e.giant = true; e.bossId = id;
  e.bossDef = { name: def.name, title: def.title, c1: def.c1, c2: def.c2, elem: def.elem, giant: true, hidden: false };
  e.type = id; e.def = { name: def.name, c1: def.c1, c2: def.c2, ai: 'giant' };
  e.r = def.r;
  e.maxHp = e.hp = def.hp * b.hpMulF * (1 + b.t / 300);
  e.atk = def.atk * b.atkMulF * (1 + b.t / 400);
  e.touchAtk = e.atk * 0.5;
  e.speed = def.speed; e.elem = def.elem; e.kbRes = 1; e.xp = 0;
  e.alpha = 1; e.jump = 0; e.invuln = INTRO_TIME; e.enter = INTRO_TIME; e.face = b.player.x >= e.x ? 1 : -1;
  e.dmgTakenMul = 1;
  e.g = {
    id, def, state: 'enter', st: 0, phase: 1, enraged: false, p2Done: false, enrDone: false, queue: [],
    act: null, last: null, cds: {}, gap: 0.6, moveT: 0,
    brk: 0, brkLock: 0, breakT: 0, coreT: 0, summons: [], hits: 0, used: {},
    ultName: null, ultT: 0,
  };
  if (b.gw && b.gw.skip) { e.invuln = e.enter = 0.5; b.gw.introT = Math.min(b.gw.introT, 0.6); } // 登場を飛ばした
  setAnim(b, e, 'spawn', { dur: Math.min(INTRO_TIME * 0.6, e.enter) });
  if (!b.gw) b.gw = newWorld();
  b.gw.boss = e;
  return e;
}
function newWorld() { return { floors: [], timers: [], warnT: 0, warnBoss: null, introT: 0 }; }
/** 床・状態異常の処理（updateGiantWorld）を動かす入れ物を用意する（強敵モンスターも同じ仕組みを使う） */
export function ensureGiantWorld(b) { if (!b.gw) b.gw = newWorld(); return b.gw; }

/** WARNING を出してから巨大ボスを出す（engine の updateSpawner から呼ぶ。スキップできる） */
export function startGiantWarning(b, id) {
  if (!b.gw) b.gw = newWorld();
  b.gw.warnT = WARN_TIME; b.gw.warnBoss = id;
  b.gw.introT = WARN_TIME + INTRO_TIME;
  const p = b.player;
  p.iframes = Math.max(p.iframes, WARN_TIME + INTRO_TIME + 0.4);
  b.ebullets.length = 0; b.telegraphs.length = 0;
  b.emit('giantWarning', { boss: id });
  b.emit('sfx', { name: 'warning' });
}
/** 登場演出を飛ばす（画面のタップ）。WARNING 中なら直ちに出現させ、登場演出の残りを 0.5 秒にする */
export function skipGiantIntro(b) {
  const w = b.gw;
  if (!w || !(w.warnT > 0 || w.introT > 0)) return false;
  w.skip = true;
  if (w.warnT > 0) w.warnT = 0.001; // 次の更新で出現（出現の演出は短くなる：createGiantEntity）
  const e = w.boss;
  if (e && e.g && e.g.state === 'enter') { const rest = Math.min(e.enter, 0.5); e.enter = rest; e.invuln = rest; }
  w.introT = Math.min(w.introT, 0.6);
  // 登場の間の無敵（6 秒ほど）を、短くなった演出に合わせて縮める（少なくとも 1.2 秒は残す）
  b.player.iframes = Math.min(Math.max(b.player.iframes, 1.2), 1.2);
  return true;
}

// ------------------------------------------------------------
// 毎フレーム：巨大ボス本体
// ------------------------------------------------------------
export function updateGiant(b, e, dt) {
  const g = e.g, p = b.player;
  g.st += dt;
  if (e.invuln > 0) e.invuln -= dt;
  if (g.coreT > 0 && (g.coreT -= dt) <= 0) { g.coreT = 0; b.emit('giantWeak', { on: false }); }
  if (g.brkLock > 0) g.brkLock -= dt;
  if (g.brk > 0 && g.state !== 'break') g.brk = Math.max(0, g.brk - dt * 0.012);
  if (g.ultT > 0 && (g.ultT -= dt) <= 0) g.ultName = null;
  e.dmgTakenMul = (g.state === 'break' ? BREAK_MUL : 1) * (g.coreT > 0 ? CORE_MUL : 1);
  e.noTouch = g.state === 'enter' || g.state === 'trans' || g.state === 'break' || (g.act && g.act.dashing);
  for (const k in g.cds) if (g.cds[k] > 0) g.cds[k] -= dt;
  // 召喚した敵の生存確認
  if (g.summons.length) g.summons = g.summons.filter((m) => !m.dead && m.summonOf === e.id);

  if (g.state === 'enter') {
    e.enter -= dt;
    if (e.enter <= 0) { e.enter = 0; e.invuln = 0; toIdle(b, e, 0.5); }
    return;
  }
  // 形態の境目（演出中・ブレイク中に越えたら、終わってから順番に）
  const ratio = e.hp / e.maxHp;
  if (!g.p2Done && ratio <= PHASE2_AT) { g.p2Done = true; g.queue.push('p2'); }
  if (!g.enrDone && ratio <= ENRAGE_AT) { g.enrDone = true; g.queue.push('enrage'); }
  if (g.state === 'trans') {
    g.transT -= dt;
    if (g.transT <= 0) { e.invuln = 0; toIdle(b, e, 0.35); }
    return;
  }
  if (g.queue.length && g.state !== 'break') { startTransition(b, e, g.queue.shift()); return; }
  if (g.state === 'break') {
    g.breakT -= dt;
    if (g.breakT <= 0) { g.brk = 0; g.brkLock = BREAK_LOCK; setAnim(b, e, 'recover', { dur: 0.6 }); toIdle(b, e, 0.6); b.emit('giantBreak', { on: false }); }
    return;
  }
  // 攻撃中
  if (g.act) {
    const a = g.act;
    a.t += dt;
    runActTimeline(b, e, a);
    if (a.dashing) stepDash(b, e, a, dt);
    if (a.t >= a.recStart && g.state !== 'recovery') { g.state = 'recovery'; if (a.recAnim) setAnim(b, e, a.recAnim, { dur: a.dur - a.recStart }); }
    else if (a.t >= a.hitT && g.state === 'windup') g.state = 'active';
    if (a.t >= a.dur) { g.act = null; toIdle(b, e, gapOf(b, e)); }
    return;
  }
  // 移動して次の攻撃を選ぶ
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (Math.abs(dx) > 30) e.face = dx > 0 ? 1 : -1;
  g.gap -= dt;
  const want = g.want;
  let moving = false;
  if (want && g.gap <= 0) {
    // 選んだ攻撃が届く距離まで近づく（離れる）。1.6 秒で届かなければ別の攻撃にする
    g.moveT += dt;
    const inR = d >= want.min && d <= want.max;
    if (inR || g.moveT > 1.6) {
      if (inR) startAttack(b, e, want.a);
      g.want = null; g.moveT = 0;
      if (!inR) g.gap = 0.1;
    } else {
      const dir = d > want.max ? 1 : -1;
      // 近接攻撃を選んだときは走って詰める（それでもプレイヤーの移動速度 150 よりは遅い）
      const sp = e.speed * (e.slowF || 1) * (dir > 0 && (want.a.shape === 'cone' || want.a.at === 'self') ? 2.1 : d > want.max + 200 ? 1.7 : 1);
      e.x += dx / d * sp * dt * dir; e.y += dy / d * sp * dt * dir;
      moving = true;
    }
  } else if (g.gap <= 0) {
    const w = chooseAttack(b, e, d);
    if (w) { g.want = w; g.moveT = 0; }
    else g.gap = 0.3;
  } else if (d > 260) {
    e.x += dx / d * e.speed * (e.slowF || 1) * dt; e.y += dy / d * e.speed * (e.slowF || 1) * dt;
    moving = true;
  }
  clampArena(b, e);
  if (g.state === 'idle' || g.state === 'move') {
    const fast = want && (want.a.shape === 'cone' || want.a.at === 'self');
    const ms = moving ? (fast || d > (want ? want.max : 260) + 200 ? 'run' : 'move') : 'idle';
    g.state = moving ? 'move' : 'idle';
    if (e.ga.act !== ms && (e.ga.loop || b.t - e.ga.start > e.ga.dur)) setAnim(b, e, ms, { loop: true });
  }
}

function toIdle(b, e, gap) {
  const g = e.g;
  g.state = 'idle'; g.gap = gap;
  setAnim(b, e, 'idle', { loop: true });
}
function gapOf(b, e) {
  const g = e.g;
  const k = g.enraged ? 2 : g.phase >= 2 ? 1 : 0;
  return ATTACK_GAP[k] * (0.8 + b.rng() * 0.4);
}
function phaseIdx(g) { return g.enraged ? 2 : g.phase >= 2 ? 1 : 0; }
function clampArena(b, e) {
  const A = b.arena;
  if (!A) return;
  const dx = e.x - A.x, dy = e.y - A.y, d = Math.hypot(dx, dy), R = A.r - e.r * 0.6;
  if (d > R) { e.x = A.x + dx / d * R; e.y = A.y + dy / d * R; }
}

/** 動作（見た目）を変える。renderer の giant 描画が e.ga を読んでコマを決める */
export function setAnim(b, e, act, o = {}) {
  e.ga = { act, start: b.t, dur: o.dur || 1, hit: o.hit || 0, loop: !!o.loop, id: (e.ga ? e.ga.id : 0) + 1 };
}

// ------------------------------------------------------------
// 攻撃の選び方：距離・クールダウン・形態ごとの優先度・同じ攻撃の連続を避ける
// ------------------------------------------------------------
function rangeOf(b, e, a, phase) {
  const G = attackGeo(a, phase);
  const r = e.r;
  switch (a.shape) {
    case 'cone': return { min: 0, max: G.r * 0.85, ideal: G.r * 0.55 };
    case 'line': return a.dash ? { min: G.len * 0.25, max: G.len * 0.95 } : { min: 0, max: G.len * 0.92 };
    case 'circle': return a.at === 'self' ? { min: 0, max: G.r * 0.9 + PR } : { min: 0, max: 640 };
    case 'ring': return a.at === 'self' ? { min: Math.max(r * 0.6, G.r1 * 0.6), max: G.r2 * 1.05 } : { min: 0, max: 640 };
    case 'multi_circle': return { min: 0, max: 640 };
    case 'projectile': return { min: 140, max: 640 };
    case 'summon': return { min: 0, max: 640 };
  }
  return { min: 0, max: 640 };
}
function available(b, e, a) {
  const g = e.g;
  if ((a.phase || 1) > g.phase) return false;
  if ((g.cds[a.id] || 0) > 0) return false;
  if (a.shape === 'summon') { const G = attackGeo(a, g.phase); if (g.summons.length + 1 > G.max) return false; }
  return true;
}
export function chooseAttack(b, e, d) {
  const g = e.g, def = g.def;
  const list = def.attacks.filter((a) => available(b, e, a));
  if (!list.length) return null;
  const cand = list.length > 1 ? list.filter((a) => a.id !== g.last) : list;
  let total = 0;
  const ws = cand.map((a) => {
    const R = rangeOf(b, e, a, g.phase);
    const inR = d >= R.min && d <= R.max;
    let w = inR ? 1 : 0.35;
    if (a.ult) w *= g.enraged ? 1.8 : 1.25;
    if (g.lastA && g.lastA.next === a.id) w *= 1.7; // 連携（爪 → ブレス など）
    w *= 1 / (1 + (g.used[a.id] || 0) * 0.15); // 使った回数が多い攻撃は少し選ばれにくい（偏り防止）
    total += w;
    return w;
  });
  let r = b.rng() * total;
  for (let i = 0; i < cand.length; i++) {
    r -= ws[i];
    if (r <= 0) { const R = rangeOf(b, e, cand[i], g.phase); return { a: cand[i], min: R.min, max: R.max }; }
  }
  const a = cand[cand.length - 1], R = rangeOf(b, e, a, g.phase);
  return { a, min: R.min, max: R.max };
}

// ------------------------------------------------------------
// 攻撃の実行：予兆（＝判定）を出し、予定の時刻に追加の予兆・突進・弾を出す
// ------------------------------------------------------------
export function startAttack(b, e, a) {
  const g = e.g, p = b.player;
  const pi = phaseIdx(g);
  const G = attackGeo(a, g.phase);
  const esc = escapeTime(a.shape, G, a.at, e.r);
  const warn = warnTime(a.windup, pi, esc);
  const enrMul = g.enraged ? (g.def.enrageDmg || 1.15) : 1;
  const act = {
    a, t: 0, G, warn, hitT: warn, ev: [], dashing: false, dmg: e.atk * a.dmg * enrMul, tgs: [], id: ++g.hits,
    ang: Math.atan2(p.y - e.y, p.x - e.x), tx: p.x, ty: p.y,
  };
  g.act = act; g.state = 'windup'; g.last = a.id; g.lastA = a; g.used[a.id] = (g.used[a.id] || 0) + 1;
  g.cds[a.id] = a.cd * (g.enraged ? 0.8 : 1);
  e.face = Math.cos(act.ang) >= 0 ? 1 : -1;
  if (a.ult) { g.ultName = a.name; g.ultT = warn + 0.6; b.emit('giantUlt', { name: a.name, warn }); }
  b.emit('sfx', { name: a.ult ? 'warning' : 'magic' });
  BUILD[a.shape](b, e, act);
  // 硬直・持続
  const lastHit = Math.max(act.hitT, ...act.ev.filter((v) => v.hit).map((v) => v.t));
  act.recStart = lastHit + a.active;
  act.dur = act.recStart + a.recovery;
  act.recAnim = 'recover';
  setAnim(b, e, a.motion, { dur: act.recStart, hit: act.hitT });
  return act;
}
function runActTimeline(b, e, act) {
  for (const v of act.ev) {
    if (!v.done && act.t >= v.t) { v.done = true; if (v.fn) v.fn(); }
  }
}
function at(act, t, fn, hit = false) { act.ev.push({ t, fn, hit }); }

/** 予兆を出す（判定と同じ形）。owner を付けて、ボスが倒れたとき・形態変化のときにまとめて消す */
function tele(b, e, o) {
  const g = e.g;
  for (const k in o) if (o[k] === undefined) delete o[k]; // 未指定（undefined）で既定の色などを消さない
  const tg = b.addTelegraph(Object.assign({
    owner: e.id, giant: true, color: g.act && g.act.a.ult ? COL.ult : COL.tele, burstColor: g.def.c2, ult: !!(g.act && g.act.a.ult),
    sfx: g.def.elem === 'ice' ? 'ice' : g.def.elem === 'fire' ? 'fire' : g.def.elem === 'dark' ? 'dark' : g.def.elem === 'thunder' ? 'thunder' : 'explode',
  }, o));
  if (g.act) g.act.tgs.push(tg);
  return tg;
}
/** 当たったときの状態異常 */
function onHitStatus(a) {
  if (!a.status) return undefined;
  return (b) => applyPlayerStatus(b, a.status, b.gw && b.gw.boss);
}
function floorAt(b, e, x, y, f, baseR) {
  if (!f) return;
  const r = f.r <= 1 ? (baseR || 60) * f.r : f.r * GEO * 0.7;
  addFloor(b, e, { x, y, r, life: f.life, kind: f.kind, dps: e.atk * (f.dps || 0), slow: f.slow || 0 });
}

const BUILD = {
  cone(b, e, act) {
    const a = act.a, G = act.G, g = e.g;
    const bites = a.bites ? (g.phase >= 2 && a.p2 && a.p2.bites ? a.p2.bites : a.bites) : 1;
    const offs = bites > 1 ? [0, -0.55, 0.55, 0, -0.3, 0.3].slice(0, bites) : [0];
    offs.forEach((off, i) => {
      const t0 = i * (a.biteGap || 0.3);
      const warn = i === 0 ? act.warn : Math.max(warnTime(a.windup * 0.75, phaseIdx(g), escapeTime('cone', G, 'self', e.r)), 0.65);
      const mk = () => {
        const ang = i === 0 ? act.ang : Math.atan2(b.player.y - e.y, b.player.x - e.x) + off;
        tele(b, e, { shape: 'cone', x: e.x, y: e.y, ang, r: G.r, half: G.half, warn, dmg: act.dmg, active: a.active, onHit: onHitStatus(a), art: fxArt(g, a.motion === 'breath' ? 'breath' : 'slash') });
      };
      if (i === 0) mk(); else at(act, t0, mk);
      if (i > 0) act.ev.push({ t: t0 + warn, hit: true });
      else act.hitT = warn;
    });
    // 堕天剣：光の斬撃のあとに闇の斬撃（もう一度狙い直す）
    if (a.dual) {
      const t0 = act.warn * 0.55;
      const warn = Math.max(0.75, escapeTime('cone', G, 'self', e.r) * 1.1 + 0.05);
      at(act, t0, () => tele(b, e, { shape: 'cone', x: e.x, y: e.y, ang: Math.atan2(b.player.y - e.y, b.player.x - e.x), r: G.r, half: G.half, warn, dmg: act.dmg, active: a.active, color: '#b05aff', burstColor: '#7a2aff' }));
      act.ev.push({ t: t0 + warn, hit: true });
    }
    const p2 = g.phase >= 2 ? a.p2 || {} : {};
    // 氷爪：第二形態で氷柱が降る（小さな円・順番に）
    if (p2.icicles) {
      for (let i = 0; i < p2.icicles; i++) {
        const t0 = act.warn + 0.15 + i * 0.22;
        const r = 30 * GEO;
        const warn = Math.max(0.7, escapeTime('circle', { r }, 'target') * 1.1 + 0.05);
        at(act, t0, () => {
          const q = b.player, aa = b.rng() * TAU, dd = i === 0 ? 0 : 40 + b.rng() * 60;
          tele(b, e, { shape: 'circle', x: q.x + Math.cos(aa) * dd, y: q.y + Math.sin(aa) * dd, r, warn, dmg: act.dmg * 0.6, active: 0.25, art: 'icicle', burstColor: '#bff4ff', sfx: 'ice' });
        });
        act.ev.push({ t: t0 + warn, hit: true });
      }
    }
    // 魔剣斬：第二形態で炎の斬撃が前へ飛ぶ（直線）
    if (p2.wave) {
      const t0 = act.warn * 0.6;
      const len = 300 * GEO * 0.9, w = 34 * GEO;
      const warn = Math.max(0.7, (w / 2 + PR) / BASE_MOVE * 1.1 + 0.05);
      at(act, t0, () => tele(b, e, { shape: 'rect', x: e.x, y: e.y, ang: Math.atan2(b.player.y - e.y, b.player.x - e.x), len, w, warn, dmg: act.dmg * 0.8, active: 0.3, art: 'fire_burst', burstColor: '#ff7a2a' }));
      act.ev.push({ t: t0 + warn, hit: true });
    }
    if (p2.floorP2) at(act, act.warn, () => floorAt(b, e, e.x + Math.cos(act.ang) * G.r * 0.55, e.y + Math.sin(act.ang) * G.r * 0.55, p2.floorP2));
  },
  line(b, e, act) {
    const a = act.a, G = act.G, g = e.g;
    const p2 = g.phase >= 2 ? a.p2 || {} : {};
    const dashes = a.dash ? (p2.dashes || 1) : 1;
    let t0 = 0;
    for (let i = 0; i < dashes; i++) {
      const warn = i === 0 ? act.warn : warnTime(a.windup * 0.8, phaseIdx(g), escapeTime('line', G));
      const mk = () => {
        const ang = i === 0 ? act.ang : Math.atan2(b.player.y - e.y, b.player.x - e.x);
        const tg = tele(b, e, { shape: 'rect', x: e.x, y: e.y, ang, len: G.len, w: G.w, warn, dmg: act.dmg, active: a.active, onHit: onHitStatus(a), art: a.dash ? null : fxArt(g, 'beam') });
        if (a.dash) {
          // 予兆が終わったら、その線の上を突進する（本体の接触ダメージは無し。判定は予兆の長方形）
          at(act, act.t + warn, () => {
            act.dashing = true; act.dx0 = e.x; act.dy0 = e.y; act.dAng = ang; act.dT = 0; act.dLen = G.len - e.r * 0.3;
            // 1 回目の突進は攻撃の動作（charge）の後半がそのまま突進の姿。2 回目以降は走る動作
            if (i > 0) setAnim(b, e, 'run', { loop: true });
            if (a.floor) for (let k = 1; k <= (a.floor.along || 1); k++) {
              const f = k / ((a.floor.along || 1) + 1);
              floorAt(b, e, tg.x + Math.cos(ang) * G.len * f, tg.y + Math.sin(ang) * G.len * f, a.floor);
            }
          });
        }
        if (p2.echo) at(act, act.t + warn, () => echoOf(b, e, tg, p2.echo));
      };
      if (i === 0) mk(); else at(act, t0, mk);
      if (i > 0) act.ev.push({ t: t0 + warn, hit: true });
      t0 += warn + a.active + 0.25;
    }
    // 触手追撃：第二形態でもう 1 本（角度をずらして狙い直す）
    if (p2.follow) {
      const tt = act.warn * 0.6;
      const warn = Math.max(0.75, escapeTime('line', G) * 1.1 + 0.05);
      at(act, tt, () => tele(b, e, { shape: 'rect', x: e.x, y: e.y, ang: Math.atan2(b.player.y - e.y, b.player.x - e.x) + (b.rng() < 0.5 ? -0.35 : 0.35), len: G.len, w: G.w, warn, dmg: act.dmg * 0.8, active: a.active }));
      act.ev.push({ t: tt + warn, hit: true });
    }
  },
  circle(b, e, act) {
    const a = act.a, G = act.G, g = e.g;
    const p2 = g.phase >= 2 ? a.p2 || {} : {};
    const self = a.at === 'self';
    const cx = self ? e.x : act.tx, cy = self ? e.y : act.ty;
    const pull = a.pull ? Math.min(PULL_MAX, (p2.pull || a.pull)) : 0;
    const tg = tele(b, e, { shape: 'circle', x: cx, y: cy, r: G.r, warn: act.warn, dmg: act.dmg, active: a.active, pull, onHit: onHitStatus(a), art: fxArt(g, 'blast'),
      onFire: () => { if (a.floor) floorAt(b, e, tg.x, tg.y, a.floor, G.r); if (a.core && g.phase >= 2) exposeCore(b, e, a.core); } });
    // 爆発のあとの外側の輪（中に戻る or 外へ逃げる。最初から表示する）
    const after = a.after || (p2.shock ? { ring: p2.shock, delay: 0.5, dmg: 0.6 } : null);
    if (after) {
      const r1 = after.ring[0] * GEO, r2 = after.ring[1] * GEO;
      tele(b, e, { shape: 'ring', x: cx, y: cy, r1, r2, warn: act.warn + after.delay, dmg: act.dmg * after.dmg, active: 0.3, art: fxArt(g, 'ring') });
      act.ev.push({ t: act.warn + after.delay, hit: true });
    }
    const echo = g.enraged && a.enr && a.enr.echo;
    if (echo) at(act, act.warn, () => echoOf(b, e, tg, echo));
  },
  ring(b, e, act) {
    const a = act.a, G = act.G, g = e.g;
    const p2 = g.phase >= 2 ? a.p2 || {} : {};
    const self = a.at === 'self';
    const cx = self ? e.x : act.tx, cy = self ? e.y : act.ty;
    const pull = a.pull ? Math.min(PULL_MAX, (p2.pull || a.pull)) : 0;
    const tg = tele(b, e, { shape: 'ring', x: cx, y: cy, r1: G.r1, r2: G.r2, warn: act.warn, dmg: act.dmg, active: a.active, pull, onHit: onHitStatus(a), art: fxArt(g, 'ring'),
      onFire: () => { if (a.core && g.phase >= 2) exposeCore(b, e, a.core); } });
    // 大海嘯：第二形態で外側にもう 1 段の波（内側が終わった直後。安全地帯＝中心と、さらに外）
    if (p2.wave2) {
      const r1 = p2.wave2[0] * GEO, r2 = p2.wave2[1] * GEO;
      const warn = act.warn + 0.6;
      tele(b, e, { shape: 'ring', x: cx, y: cy, r1, r2, warn, dmg: act.dmg * 0.8, active: 0.3, art: fxArt(g, 'ring') });
      act.ev.push({ t: warn, hit: true });
    }
    const echo = g.enraged && a.enr && a.enr.echo;
    if (echo) at(act, act.warn, () => echoOf(b, e, tg, echo));
  },
  multi_circle(b, e, act) {
    const a = act.a, G = act.G, g = e.g;
    const p2 = g.phase >= 2 ? a.p2 || {} : {};
    const waves = g.enraged && a.enr && a.enr.waves ? a.enr.waves : (p2.waves || 1);
    const seq = a.seq || 0;
    const esc = escapeTime('multi_circle', G);
    for (let w = 0; w < waves; w++) {
      const t0 = w === 0 ? 0 : act.warn + (w - 1) * (act.warn * 0.7) + 0.2;
      const warnW = w === 0 ? act.warn : warnTime(a.windup * 0.75, phaseIdx(g), esc);
      const mk = () => {
        const q = b.player;
        // 自分の位置から、ボス → プレイヤーの方向へ一列（順番に着弾）。2 波目以降は今の位置を狙い直す
        const ang = Math.atan2(q.y - e.y, q.x - e.x) + (w % 2 ? 0.5 : 0);
        const px = w === 0 ? act.tx : q.x, py = w === 0 ? act.ty : q.y;
        for (let i = 0; i < G.n; i++) {
          const off = (i - (G.n - 1) / 2) * G.spacing;
          const x = px + Math.cos(ang) * off, y = py + Math.sin(ang) * off;
          const delay = i * seq;
          const col = a.dual ? (i % 2 ? '#b05aff' : '#ffe46a') : undefined;
          const tg = tele(b, e, { shape: 'circle', x, y, r: G.r, warn: warnW + delay, dmg: act.dmg, active: 0.3, onHit: onHitStatus(a), art: fxArt(g, 'pillar'), color: col,
            follow: a.track && i === 0 ? 0.5 : 0,
            onFire: () => { if (a.floor) floorAt(b, e, tg.x, tg.y, a.floor, G.r); } });
          if (a.echo) at(act, act.t + warnW + delay, () => echoOf(b, e, tg, a.echo));
          act.ev.push({ t: t0 + warnW + delay, hit: true });
        }
      };
      if (w === 0) mk(); else at(act, t0, mk);
    }
    // 第二形態の追加：隕石（プレイヤーの周り）・衛星弾（追尾して固定）
    const extra = p2.meteors || p2.satellites || 0;
    for (let i = 0; i < extra; i++) {
      const t0 = act.warn * 0.4 + i * 0.25;
      const warn = Math.max(warnTime(a.windup * 0.8, phaseIdx(g), esc), 0.8);
      at(act, t0, () => {
        const q = b.player, aa = b.rng() * TAU, dd = p2.satellites ? 0 : 60 + b.rng() * 110;
        tele(b, e, { shape: 'circle', x: q.x + Math.cos(aa) * dd, y: q.y + Math.sin(aa) * dd, r: G.r * 0.85, warn, dmg: act.dmg * 0.7, active: 0.25, follow: p2.satellites ? 0.5 : 0, art: fxArt(g, 'pillar') });
      });
      act.ev.push({ t: t0 + warn, hit: true });
    }
    // 超新星：最後に本体の周りの輪
    if (a.after) {
      const r1 = a.after.ring[0] * GEO, r2 = a.after.ring[1] * GEO;
      const last = Math.max(...act.ev.map((v) => v.t));
      const t0 = act.warn * 0.5;
      const warn = last - t0 + a.after.delay;
      at(act, t0, () => tele(b, e, { shape: 'ring', x: e.x, y: e.y, r1, r2, warn, dmg: act.dmg * a.after.dmg, active: 0.3, art: fxArt(g, 'ring'), color: COL.ult }));
      act.ev.push({ t: t0 + warn, hit: true });
    }
  },
  projectile(b, e, act) {
    const a = act.a, G = act.G, g = e.g;
    const p2 = g.phase >= 2 ? a.p2 || {} : {};
    const volleys = p2.volleys || 1;
    for (let v = 0; v < volleys; v++) {
      const t0 = v * 0.55;
      const mk = () => {
        const q = b.player;
        const ang = v === 0 ? act.ang : Math.atan2(q.y - e.y, q.x - e.x);
        const warn = v === 0 ? act.warn : Math.max(0.65, act.warn * 0.6);
        const dist = Math.hypot(q.x - e.x, q.y - e.y);
        const paths = [];
        for (let i = 0; i < G.n; i++) {
          const off = G.n === 1 ? 0 : (i - (G.n - 1) / 2) * (G.spread / Math.max(1, G.n - 1)) * (G.n > 3 ? 1.6 : 1);
          paths.push(bulletPath(e, a, G, ang + off, i, G.n, dist));
        }
        for (const pts of paths) tele(b, e, { shape: 'path', x: e.x, y: e.y, pts, w: G.r * 2, warn, dmg: 0, hit: false, color: COL.lane });
        at(act, act.t + warn, () => {
          for (const pts of paths) {
            const bl = b.addEBullet(pts[0][0], pts[0][1], 0, 0, act.dmg, { r: G.r, life: (pts.length - 1) * PATH_DT, color: g.def.c2, kind: (a.bullet && a.bullet.kind) || 'orb' });
            bl.path = pts; bl.owner = e.id; bl.status = a.status || null;
            const fe = a.floorEnd || p2.floorEnd;
            if (fe) bl.onEnd = (bb) => floorAt(bb, e, bl.x, bl.y, fe);
          }
          b.emit('sfx', { name: 'shoot' });
        });
        if (v > 0) act.ev.push({ t: t0 + warn, hit: true });
      };
      if (v === 0) mk(); else at(act, t0, mk);
    }
  },
  summon(b, e, act) {
    const a = act.a, G = act.G, g = e.g;
    const room = Math.max(0, G.max - g.summons.length);
    const n = Math.min(G.n, room);
    const q = b.player;
    const base = Math.atan2(q.y - e.y, q.x - e.x);
    for (let i = 0; i < n; i++) {
      const ang = base + (i - (n - 1) / 2) * 0.9;
      const dd = Math.min(220, Math.hypot(q.x - e.x, q.y - e.y) * 0.6 + 60);
      const x = e.x + Math.cos(ang) * dd, y = e.y + Math.sin(ang) * dd;
      tele(b, e, { shape: 'circle', x, y, r: G.r * 0.55, warn: act.warn + i * 0.12, dmg: act.dmg, active: 0.25, color: COL.summon, art: 'dark_pillar',
        onFire: (bb) => {
          if (!g.state || g.state === 'dead' || e.dead) return;
          if (g.summons.length >= G.max) return;
          const m = bb.spawnEnemy(a.summon || 'archer', x, y, { force: true });
          if (m) { m.summonOf = e.id; g.summons.push(m); bb.addFx({ type: 'puff', x, y, r: 26, life: 0.45, color: g.def.c2 }); }
        } });
    }
  },
};

/** 弾の軌道（点の列）。直線・曲がる（curve）・加速（accel）・ボスの周りを回ってから飛ぶ（spin）・着弾（lava）を同じ計算で */
export function bulletPath(e, a, G, ang, i, n, dist) {
  const pts = [];
  let x = e.x, y = e.y, vx = Math.cos(ang) * G.speed, vy = Math.sin(ang) * G.speed;
  let life = G.life;
  if (a.floorEnd) life = Math.max(0.7, Math.min(G.life, dist / G.speed)); // 火山弾：狙った距離で着弾する
  const curve = a.curve ? a.curve * (i % 2 ? -1 : 1) : 0;
  const accel = a.accel || 0;
  const spin = a.spin || 0;
  const orbR = e.r * 1.25, w = 3.2;
  const steps = Math.ceil((life + spin) / PATH_DT);
  for (let s = 0; s <= steps; s++) {
    const t = s * PATH_DT;
    if (spin && t <= spin) {
      const a0 = ang + (i / Math.max(1, n)) * TAU * 0.25 + t * w;
      x = e.x + Math.cos(a0) * orbR; y = e.y + Math.sin(a0) * orbR;
      if (t + PATH_DT > spin) { vx = Math.cos(ang) * G.speed; vy = Math.sin(ang) * G.speed; }
    } else if (s > 0) {
      if (curve) { const c = Math.cos(curve * PATH_DT), sn = Math.sin(curve * PATH_DT); const nvx = vx * c - vy * sn; vy = vx * sn + vy * c; vx = nvx; }
      if (accel) { vx *= 1 + accel * PATH_DT; vy *= 1 + accel * PATH_DT; }
      x += vx * PATH_DT; y += vy * PATH_DT;
    }
    pts.push([x, y]);
  }
  return pts;
}
/** 弾の位置（点の列の上を時間で進む） */
export function pathPos(pts, t) {
  const f = t / PATH_DT, i = Math.floor(f);
  if (i >= pts.length - 1) return pts[pts.length - 1];
  const k = f - i, p0 = pts[i], p1 = pts[i + 1];
  return [p0[0] + (p1[0] - p0[0]) * k, p0[1] + (p1[1] - p0[1]) * k];
}

/** 同じ場所がもう一度爆発する（時空の遅延攻撃・怒りの必殺技）。新しい予兆を delay 秒出してから */
function echoOf(b, e, tg, delay) {
  if (e.dead || !e.g || e.g.state === 'dead') return;
  const shapeEsc = tg.shape === 'circle' ? (tg.r + PR) / BASE_MOVE : tg.shape === 'ring' ? ((tg.r2 - tg.r1) / 2 + PR) / BASE_MOVE : tg.shape === 'rect' ? (tg.w / 2 + PR) / BASE_MOVE : 0.6;
  const o = { shape: tg.shape, x: tg.x, y: tg.y, r: tg.r, r1: tg.r1, r2: tg.r2, ang: tg.ang, len: tg.len, w: tg.w, half: tg.half,
    warn: Math.max(delay, shapeEsc * 1.1 + 0.05), dmg: tg.dmg * 0.8, active: 0.3, color: '#5af0ff', burstColor: e.g.def.c2, echo: true };
  b.addTelegraph(Object.assign({ owner: e.id, giant: true }, o));
}
function exposeCore(b, e, t) {
  const g = e.g;
  if (g.coreT <= 0) b.emit('giantWeak', { on: true, t });
  g.coreT = Math.max(g.coreT, t);
}
/** 予兆が終わった瞬間の見た目（提供エフェクト fx/{名前}）。判定とは無関係。ボスごとに属性・個性に合わせる */
const FX_SET = {
  fire_dragon: { slash: 'giant_slash', breath: 'flame_thrower', blast: 'inferno', ring: 'fire_burst', pillar: 'fire_pillar', beam: 'fire_tornado' },
  ice_dragon: { slash: 'vacuum_slash', breath: 'blizzard', blast: 'area_freeze', ring: 'absolute_zero', pillar: 'icicle', beam: 'ice_spear' },
  gold_dragon: { slash: 'cross_slash', breath: 'heavenly_light', blast: 'holy_burst', ring: 'divine_domain', pillar: 'light_pillar', beam: 'holy_spear' },
  sea_god: { slash: 'water_wave', breath: 'water_wave', blast: 'water_wave', ring: 'water_wave', pillar: 'water_ball', beam: 'water_wave' },
  hydra: { slash: 'combo_slash', breath: 'poison_mist', blast: 'poison_mist', ring: 'sweep', pillar: 'poison_pool', beam: 'poison_ball' },
  ancient_golem: { slash: 'heavy_hit', breath: 'impact', blast: 'earthquake', ring: 'ground_smash', pillar: 'rock_projectile', beam: 'lightning_spear' },
  undead_king: { slash: 'dark_slash', breath: 'curse', blast: 'curse', ring: 'abyss_burst', pillar: 'dark_pillar', beam: 'dark_ball' },
  fallen_angel: { slash: 'cross_slash', breath: 'fallen_wave', blast: 'fallen_wave', ring: 'fallen_wave', pillar: 'judgment', beam: 'holy_spear' },
  inferno_king: { slash: 'giant_slash', breath: 'flame_thrower', blast: 'inferno', ring: 'circular_slash', pillar: 'fire_pillar', beam: 'fire_tornado' },
  time_lord: { slash: 'space_cut', breath: 'time_stop', blast: 'time_stop', ring: 'time_acceleration', pillar: 'dimension_rift', beam: 'space_cut' },
  leviathan: { slash: 'water_wave', breath: 'water_wave', blast: 'water_wave', ring: 'water_wave', pillar: 'water_ball', beam: 'water_wave' },
  astral_dragon: { slash: 'vacuum_slash', breath: 'galaxy_burst', blast: 'galaxy_burst', ring: 'circular_slash', pillar: 'meteor', beam: 'lightning_spear' },
  void_god: { slash: 'dark_slash', breath: 'gravity_field', blast: 'gravity_field', ring: 'black_hole', pillar: 'void_erase', beam: 'dimensional_collapse' },
  lava_titan: { slash: 'heavy_hit', breath: 'lava_eruption', blast: 'lava_eruption', ring: 'ground_smash', pillar: 'lava_eruption', beam: 'fire_tornado' },
  cosmic_lord: { slash: 'circular_slash', breath: 'galaxy_burst', blast: 'cosmic_collapse', ring: 'supernova', pillar: 'supernova', beam: 'galaxy_burst' },
  sky_citadel: { slash: 'wind_blade', breath: 'heavenly_light', blast: 'divine_punishment', ring: 'divine_domain', pillar: 'divine_lightning', beam: 'heavenly_light' },
};
export const GIANT_FX_SET = FX_SET;
function fxArt(g, kind) {
  const set = FX_SET[g.id] || FX_SET.fire_dragon;
  return set[kind] || set.blast;
}

// ------------------------------------------------------------
// 突進
// ------------------------------------------------------------
function stepDash(b, e, a, dt) {
  const dur = 0.32;
  a.dT += dt;
  const k = Math.min(1, a.dT / dur);
  const ease = 1 - (1 - k) * (1 - k);
  const px = e.x;
  e.x = a.dx0 + Math.cos(a.dAng) * a.dLen * ease;
  e.y = a.dy0 + Math.sin(a.dAng) * a.dLen * ease;
  e.vx = (e.x - px) / Math.max(dt, 1e-3);
  clampArena(b, e);
  if (k >= 1) { a.dashing = false; e.vx = 0; } // 硬直の動作は攻撃の硬直（recStart）から
}

// ------------------------------------------------------------
// 形態変化・怒り（1 回だけ。演出中はプレイヤーも無敵）
// ------------------------------------------------------------
function cancelAction(b, e) {
  const g = e.g;
  g.act = null; g.want = null;
  clearOwned(b, e);
}
/** 巨大ボスの攻撃 1 発で減る HP の上限（最大 HP に対する割合）。満タンから 1 発では倒されない（理不尽な即死の防止） */
export const GIANT_HIT_CAP = 0.45;
/** そのボスの予兆・敵弾・床・予約をすべて消す */
export function clearOwned(b, e) {
  b.telegraphs = b.telegraphs.filter((t) => t.owner !== e.id);
  b.ebullets = b.ebullets.filter((x) => x.owner !== e.id);
  if (b.gw) { b.gw.floors.length = 0; b.gw.timers.length = 0; }
}
function startTransition(b, e, kind) {
  const g = e.g, p = b.player;
  cancelAction(b, e);
  b.ebullets.length = 0; b.telegraphs.length = 0; // 雑魚の弾・予兆も消す（演出中の不公平な被弾を防ぐ）
  const dur = kind === 'p2' ? (g.def.phase2.ms || 1200) / 1000 + 0.4 : 1.1;
  g.state = 'trans'; g.transT = dur;
  e.invuln = dur;
  p.iframes = Math.max(p.iframes, dur + 0.6);
  if (b.pst) { b.pst.frozenT = 0; }
  // 近すぎるプレイヤーを押し戻す（ダメージは無し）
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, R = e.r + 120;
  if (d < R) { p.x = e.x + dx / d * R; p.y = e.y + dy / d * R; }
  if (kind === 'p2') {
    g.phase = 2;
    for (const k in g.cds) g.cds[k] = Math.min(g.cds[k], 0.5);
    setAnim(b, e, 'enrage', { dur });
    b.emit('giantPhase', { phase: 2, name: g.def.phase2.name, effect: g.def.phase2.effect, boss: e.bossId });
  } else {
    g.enraged = true;
    setAnim(b, e, 'roar', { dur });
    b.emit('giantEnrage', { boss: e.bossId });
  }
  b.emit('shake', { amt: 18 });
  b.addFx({ type: 'ring', x: e.x, y: e.y, r0: e.r, r1: e.r * 5, life: 0.8, color: g.def.aura });
  b.emit('sfx', { name: 'warning' });
}

// ------------------------------------------------------------
// 被弾・ブレイク・撃破
// ------------------------------------------------------------
export function giantOnHit(b, e, dmg) {
  const g = e.g;
  if (!g) return;
  // 被弾の動作：待機・移動中に大きめの一撃を受けたとき（2.5 秒に 1 回まで。攻撃の動作は止めない・見た目だけ）
  if ((g.state === 'idle' || g.state === 'move') && dmg > e.maxHp * 0.004 && b.t - (g.hurtAt || -9) > 2.5) { g.hurtAt = b.t; setAnim(b, e, 'hurt', { dur: 0.42 }); }
  if (g.state === 'enter' || g.state === 'trans' || g.state === 'break' || g.state === 'dead' || g.brkLock > 0) return;
  g.brk += dmg / e.maxHp / BREAK_AT * (g.state === 'recovery' ? 2 : 1);
  if (g.brk >= 1) {
    g.brk = 1;
    cancelAction(b, e);
    g.state = 'break'; g.breakT = BREAK_TIME;
    setAnim(b, e, 'stagger', { dur: BREAK_TIME, loop: false });
    b.emit('giantBreak', { on: true, t: BREAK_TIME });
    b.emit('shake', { amt: 10 });
    b.addFx({ type: 'ring', x: e.x, y: e.y - e.r, r0: 20, r1: e.r * 2.4, life: 0.5, color: '#ffffff' });
  }
}
/** 撃破：すべての攻撃・召喚を止め、死体（死亡モーション → 消滅）を残す。報酬は engine の onBossDeath（1 回だけ） */
export function giantOnDeath(b, e) {
  const g = e.g;
  g.state = 'dead'; g.act = null; g.want = null; g.queue.length = 0;
  clearOwned(b, e);
  b.telegraphs.length = 0; b.ebullets.length = 0;
  for (const m of g.summons) if (!m.dead) { m.dead = true; b.addFx({ type: 'puff', x: m.x, y: m.y, r: m.r * 1.5, life: 0.5, color: g.def.c2 }); }
  g.summons.length = 0;
  for (const m of b.enemies) if (m.summonOf === e.id && !m.dead) m.dead = true;
  if (b.pst) { b.pst.frozenT = 0; b.pst.dotT = 0; b.pst.slowT = 0; }
  b.giantCorpse = { x: e.x, y: e.y, r: e.r, face: e.face, id: e.bossId, t: 0, start: b.t };
  if (b.gw) b.gw.boss = null;
  b.emit('giantDefeat', { boss: e.bossId });
}

// ------------------------------------------------------------
// プレイヤーの状態異常・床・引き寄せ（engine の step から毎フレーム）
// ------------------------------------------------------------
function pstOf(b) {
  return b.pst || (b.pst = { slowT: 0, slowF: 1, frozenT: 0, freezeImm: 0, dotT: 0, dotDps: 0, dotKind: '', tick: 0 });
}
export function applyPlayerStatus(b, s, e) {
  const st = pstOf(b), p = b.player;
  const atk = e ? e.atk : 10;
  if (s.slow) { st.slowT = Math.max(st.slowT, s.slow[1]); st.slowF = Math.max(0.5, Math.min(st.slowT > 0 ? st.slowF : 1, s.slow[0])); }
  if (s.freeze && st.freezeImm <= 0) {
    st.frozenT = Math.min(FREEZE_MAX, s.freeze); st.freezeImm = FREEZE_IMMUNE;
    st.fkind = s.fkind || 'ice'; // 見た目の種類：ice（凍結）| stone（石化）| root（根の拘束）。どれも動けない・無敵で、長さの上限は同じ
    p.iframes = Math.max(p.iframes, st.frozenT + 0.25); // 凍っている間はダメージを受けない
    b.emit('pstatus', { kind: st.fkind === 'stone' ? 'stone' : st.fkind === 'root' ? 'root' : 'freeze' });
  }
  const dot = s.curse || s.poison;
  if (dot) { st.dotT = Math.max(st.dotT, dot[0]); st.dotDps = Math.max(st.dotT > 0 ? st.dotDps : 0, atk * dot[1]); st.dotKind = s.curse ? 'curse' : 'poison'; b.emit('pstatus', { kind: st.dotKind }); }
}
export function addFloor(b, e, o) {
  if (!b.gw) b.gw = newWorld();
  const F = b.gw.floors;
  if (F.length >= 14) F.shift(); // 上限（古い床から消す）
  F.push(Object.assign({ t: 0, owner: e.id, tick: 0, color: floorColor(o.kind) }, o));
}
function floorColor(k) {
  return { fire: '#ff6a2a', lava: '#ff4a0a', ice: '#9fe8ff', poison: '#8aff3a', curse: '#b05aff', time: '#5af0d8', void: '#6a2aff', water: '#3ab8ff' }[k] || '#ff6a2a';
}
function nonLethal(b, dmg) {
  const p = b.player;
  if (!(dmg > 0)) return;
  const K = 25 * b.atkMulF;
  p.hp = Math.max(1, p.hp - dmg * (1 - b.st.armor) * (K / (K + b.defF)));
  p.hurtT = Math.max(p.hurtT, 0.12);
}
export function updateGiantWorld(b, dt) {
  const w = b.gw;
  if (!w) return;
  const p = b.player;
  // WARNING → 出現
  if (w.warnT > 0) {
    w.warnT -= dt;
    if (w.warnT <= 0) { w.warnT = 0; b.spawnBoss(w.warnBoss); }
  }
  if (w.introT > 0) w.introT -= dt;
  const st = pstOf(b);
  const play = b.phase === 'play' && !p.dead;
  // 状態異常
  if (st.freezeImm > 0) st.freezeImm -= dt;
  if (st.frozenT > 0) st.frozenT -= dt;
  if (st.slowT > 0) { st.slowT -= dt; if (st.slowT <= 0) st.slowF = 1; }
  if (st.dotT > 0) {
    st.dotT -= dt; st.tick -= dt;
    if (st.tick <= 0) { st.tick = 0.5; if (play) { nonLethal(b, st.dotDps * 0.5); if (!b.headless) b.addText(p.x, p.y - 30, st.dotKind === 'curse' ? '呪' : '毒', st.dotKind === 'curse' ? '#c07aff' : '#9aff6a', 13, 0); } }
    if (st.dotT <= 0) st.dotDps = 0;
  }
  p.moveMul = st.slowT > 0 ? st.slowF : 1;
  p.frozenT = st.frozenT;
  // 床
  for (let i = w.floors.length - 1; i >= 0; i--) {
    const f = w.floors[i];
    f.t += dt;
    if (f.t > f.life) { w.floors.splice(i, 1); continue; }
    if (!play || f.t < 0.35) continue;
    const d2 = (p.x - f.x) ** 2 + (p.y - f.y) ** 2;
    if (d2 > (f.r + PR) ** 2) continue;
    if (f.slow) { st.slowT = Math.max(st.slowT, 0.3); st.slowF = Math.max(0.5, Math.min(st.slowF, f.slow)); }
    if (f.dps > 0) {
      f.tick -= dt;
      if (f.tick <= 0) { f.tick = 0.5; if (p.iframes <= 0 && p.dashT <= 0) nonLethal(b, f.dps * 0.5); }
    }
  }
  // 引き寄せ：予兆の間、範囲の外にいるときだけ中心へ（上限 PULL_MAX）
  if (play && p.dashT <= 0) {
    for (const tg of b.telegraphs) {
      if (!tg.pull || tg.t < 0 || tg.t >= tg.warn) continue;
      if (b.inTelegraph(tg, p.x, p.y, PR)) continue;
      const dx = tg.x - p.x, dy = tg.y - p.y, d = Math.hypot(dx, dy) || 1;
      const reach = (tg.r2 || tg.r || 100) * 2.4;
      if (d > reach) continue;
      const v = Math.min(PULL_MAX, tg.pull);
      // 輪（ドーナツ）の内側にいる場合は中心へ（安全地帯のまま）。外側は輪の外縁までしか引かない
      const edge = tg.shape === 'ring' ? (d < tg.r1 ? 0 : tg.r2 + PR + 2) : tg.r + PR + 2;
      const step = Math.min(v * dt, Math.max(0, d - edge));
      p.x += dx / d * step; p.y += dy / d * step;
    }
  }
  // 死体（死亡モーションの時間）
  if (b.giantCorpse) b.giantCorpse.t += dt;
}
