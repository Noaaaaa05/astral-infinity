// =============================================================
// 強敵モンスター（強敵討伐）の AI・専用攻撃・形態変化・よろめき・出現と撃破
//   データは js/data/eliteMonsters.js。巨大ボス（giantAI.js）・既存のボス（bossAI.js）とは別の仕組みで、それらの動きは変えない。
//   床・状態異常・弾の軌道は巨大ボスと同じ仕組み（giantAI.js の addFloor / applyPlayerStatus / PATH_DT・b.gw）を使う。
//
//   状態：enter（登場演出。無敵・攻撃しない）→ idle / move（移動して次の攻撃を選ぶ）→ windup（予兆）→ active（判定）→ recovery（硬直）→ …
//         trans（第二形態・怒りへの移行。無敵・攻撃しない・プレイヤーも無敵）/ stagger（よろめき。動けない・被ダメージ増加）
//         guard（防御の構え。被ダメージ減少・攻撃しない）/ tele（瞬間移動）/ dead
//
//   公平さの決まり（tests/unit/elite.test.mjs で 48 種の攻撃すべてを確かめる）
//     ・判定は必ず予兆（telegraph）と同じ形・同じ座標。予兆が出ている間はダメージを与えない（判定は予兆の終わり〜active の間だけ）
//     ・位置は予兆を出した瞬間に固定。弾は弾の軌道そのものを予兆として描く
//     ・予兆の時間はプロファイルの値。ただし「予兆の中で一番逃げにくい点に立っていても、歩いて（移動速度 150）外へ出られる時間」の
//       1.1 倍＋0.05 秒より短くしない。形態が変わっても予兆は短くしない（プロファイル：予告時間を維持）
//     ・薙ぎ払い（円弧・回転型）は扇を順番に出すが、まとめて 1 回しか当たらない（group）。1 発の上限は最大 HP の ELITE_HIT_CAP
//     ・凍結・石化・拘束は 0.6 秒まで（その間は無敵）・4 秒は再びかからない。毒・呪い・床の継続ダメージでは倒れない（HP 1 で止まる）
//     ・形態変化・怒りの演出中は、予兆・敵弾を消し、プレイヤーを無敵にする。それぞれ 1 回だけ
//     ・倒したら、予兆・敵弾・床・予約していた攻撃・召喚した敵をすべて消す（死亡後に攻撃・召喚しない）。報酬は engine が 1 回だけ
// =============================================================
import {
  ELITE_MONSTERS, ELITE_PHASE2_AT, ELITE_ENRAGE_AT, ELITE_GAP, ELITE_WINDUP_MIN, ELITE_HIT_CAP,
  STAGGER_AT, STAGGER_TIME, STAGGER_MUL, STAGGER_LOCK, ELITE_WARN_TIME, ELITE_INTRO_TIME,
} from '../data/eliteMonsters.js';
import { BASE_MOVE, PR, PATH_DT, addFloor, applyPlayerStatus, ensureGiantWorld } from './giantAI.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const COL = { tele: '#ff3d3d', ult: '#ff2a7a', lane: '#ffb03a', summon: '#c07aff' };
/** 薙ぎ払い（円弧・回転ビーム）の 1 片ごとの遅れ（秒） */
export const SWEEP_STEP = 0.12;
/** 突進の長さ（秒） */
const DASH_DUR = 0.3;
/** 被ダメージ増加（装甲崩壊・めまい）の倍率 */
const VULN_MUL = 1.3;

export { ELITE_HIT_CAP };
export function isEliteMonster(id) { return !!ELITE_MONSTERS[id]; }

// ------------------------------------------------------------
// 攻撃の大きさ・逃げる時間・予兆の時間
// ------------------------------------------------------------
/** 判定の大きさ（ゲーム座標）。phase・enraged で数が増える攻撃は、ここで数を決める */
export function eliteGeo(a, phase = 1, enraged = false) {
  const g = a.geo;
  const p2 = phase >= 2 && a.p2 ? a.p2 : {};
  const en = enraged && a.enr ? a.enr : {};
  switch (a.kind) {
    case 'cone': return { r: g.r, half: g.deg / 2 * DEG };
    case 'arc': return { r: g.r, half: g.deg / 2 * DEG, n: g.n };
    case 'circle': return { r: g.r };
    case 'cross': return { len: g.len, w: g.w };
    case 'line': return { len: g.len, w: g.w };
    case 'multi': return { n: en.n || p2.n || g.n, r: g.r, dist: g.dist || 0, spacing: g.spacing || 0 };
    case 'fan': { // 弾どうしの角度は基本の数のときと同じ（数が増えると扇が広がる。弾の間の抜け道を残す）
      const n = en.n || p2.n || g.n, step = g.n > 1 ? g.deg / (g.n - 1) * DEG : 0;
      return { n, speed: g.speed, r: g.r, step, spread: step * (n - 1), life: 2.3 };
    }
    case 'shot': return { n: en.n || p2.n || g.n, speed: g.speed, r: g.r, gap: p2.gap || g.gap || 0, life: 2.4 };
  }
  return {};
}
/**
 * その形の予兆の中で一番逃げにくい点に立っていた場合に、歩いて（BASE_MOVE）範囲の外へ出るのにかかる時間（秒）
 *   扇：内接円の半径（半角 90 度以上は r/2）。十字：中心から斜めへ（腕の幅の半分 × √2）。直線：幅の半分。円・複数円：半径
 */
export function escapeOf(kind, G) {
  const v = BASE_MOVE;
  switch (kind) {
    case 'cone': case 'arc': {
      if (G.half >= Math.PI / 2) return (G.r / 2 + PR) / v;
      const s = Math.sin(G.half);
      return (G.r * s / (1 + s) + PR) / v;
    }
    case 'circle': case 'multi': return (G.r + PR) / v;
    case 'ring': return ((G.r2 - G.r1) / 2 + PR) / v;
    case 'line': return (G.w / 2 + PR) / v;
    case 'cross': return (G.w / 2 + PR) * Math.SQRT2 / v;
    // 扇形弾：撃たれる距離（射程の下限 110 ＋余裕）で扇の外へ出る時間。直線弾：平行に並んだ帯の外へ出る時間
    case 'fan': return (140 * Math.tan(Math.min(1.2, G.spread / 2)) + G.r + PR) / v;
    case 'shot': return ((G.n - 1) / 2 * G.gap + G.r + PR) / v;
  }
  return 0.5;
}
/** 予兆の時間：プロファイルの値（base）。歩いて逃げられる時間 × 1.1 ＋ 0.05 秒と ELITE_WINDUP_MIN より短くしない */
export function eliteWarn(base, esc) { return Math.max(ELITE_WINDUP_MIN, esc * 1.1 + 0.05, base); }
/** 予兆の下限だけ（追加の攻撃・2 発目以降に使う） */
export function minWarn(esc) { return Math.max(ELITE_WINDUP_MIN, esc * 1.1 + 0.05); }

// ------------------------------------------------------------
// 出現：強敵出現の予告 → 出現 → 登場演出
// ------------------------------------------------------------
function newEliteWorld() { return { warnT: 0, warnId: null, introT: 0, sx: 0, sy: 0, skip: false }; }
/** 強敵出現の予告を出す（engine の updateSpawner から。タップで飛ばせる）。出現する位置はここで決める（画面の中・プレイヤーの上側） */
export function startEliteWarning(b, id) {
  const w = b.ew || (b.ew = newEliteWorld());
  ensureGiantWorld(b); // 床・状態異常の時間を進める仕組み（giantAI の updateGiantWorld）
  const p = b.player;
  w.warnT = ELITE_WARN_TIME; w.warnId = id; w.introT = ELITE_WARN_TIME + ELITE_INTRO_TIME;
  const ang = -Math.PI / 2 + (b.rng() - 0.5) * 0.9;
  w.sx = p.x + Math.cos(ang) * 210; w.sy = p.y + Math.sin(ang) * 190;
  // 予告と登場の間はダメージを受けない（操作はできる）。雑魚の弾・予兆は消す
  p.iframes = Math.max(p.iframes, ELITE_WARN_TIME + ELITE_INTRO_TIME + 0.3);
  b.ebullets.length = 0; b.telegraphs.length = 0;
  b.emit('eliteWarning', { boss: id });
  b.emit('sfx', { name: 'warning' });
}
/** 登場演出を飛ばす（画面のタップ）。予告中なら直ちに出現させ、登場演出の残りを 0.4 秒にする */
export function skipEliteIntro(b) {
  const w = b.ew;
  if (!w || !(w.warnT > 0 || w.introT > 0)) return false;
  w.skip = true;
  if (w.warnT > 0) w.warnT = 0.001;
  const e = b.boss;
  if (e && e.em && e.em.state === 'enter') { const rest = Math.min(e.enter, 0.4); e.enter = rest; e.invuln = rest; }
  w.introT = Math.min(w.introT, 0.5);
  b.player.iframes = Math.min(Math.max(b.player.iframes, 1.0), 1.0);
  return true;
}
/** 毎フレーム（engine の step）：予告の時間 → 出現。死体（死亡 → 消滅の演出）の時間 */
export function updateEliteWorld(b, dt) {
  const w = b.ew;
  if (!w) return;
  if (w.warnT > 0) {
    w.warnT -= dt;
    if (w.warnT <= 0) { w.warnT = 0; b.spawnBoss(w.warnId); }
  }
  if (w.introT > 0) w.introT -= dt;
  if (b.eliteCorpse) b.eliteCorpse.t += dt;
}

/** 強敵の体を作る（engine の spawnBoss から。e は spawnEnemy で作った入れ物） */
export function createEliteEntity(b, e, id) {
  const def = ELITE_MONSTERS[id];
  e.boss = true; e.eliteMon = true; e.bossId = id;
  e.bossDef = { name: def.name, title: def.title, c1: def.c1, c2: def.c2, elem: def.elem, eliteMon: true, hidden: false };
  e.type = id; e.def = { name: def.name, c1: def.c1, c2: def.c2, ai: 'eliteMon' };
  e.r = def.r;
  e.maxHp = e.hp = def.hp * b.hpMulF * (1 + b.t / 300);
  e.atk = def.atk * b.atkMulF * (1 + b.t / 400);
  e.touchAtk = e.atk * 0.45; e.hitCap = ELITE_HIT_CAP;
  e.speed = def.speed; e.elem = def.elem; e.kbRes = 1; e.xp = 0;
  e.alpha = 1; e.jump = 0; e.invuln = ELITE_INTRO_TIME; e.enter = ELITE_INTRO_TIME; e.face = b.player.x >= e.x ? 1 : -1;
  e.dmgTakenMul = 1; e.vx = 0; e.vy = 0;
  e.em = {
    id, def, state: 'enter', st: 0, phase: 1, enraged: false, p2Done: false, enrDone: false, queue: [],
    act: null, want: null, last: null, lastA: null, cds: {}, gap: 0.6, moveT: 0, strafe: b.rng() < 0.5 ? 1 : -1, strafeT: 0,
    stg: 0, stgLock: 0, stgT: 0, vulnT: 0, guardT: 0, guardCd: 4, burst: 0, telCd: 3, tel: null,
    summons: [], used: {}, hits: 0, hov: def.fly || 0, hurtAt: -9, chain: null, transT: 0, leap: null, leapCd: 2.5, jumpH: 0,
  };
  if (b.ew && b.ew.skip) { e.invuln = e.enter = 0.4; b.ew.introT = Math.min(b.ew.introT, 0.5); }
  setAnim(b, e, 'spawn', { dur: e.enter });
  ensureGiantWorld(b);
  return e;
}

/** 動作（見た目）を変える。描画（render/eliteRender.js）が e.ea を読んでコマを決める。hf＝当たるコマの位置（0〜1） */
export function setAnim(b, e, act, o = {}) {
  e.ea = { act, start: b.t, dur: o.dur || 1, hit: o.hit || 0, hf: o.hf || 0, loop: !!o.loop, id: (e.ea ? e.ea.id : 0) + 1 };
}

// ------------------------------------------------------------
// 毎フレーム：強敵本体
// ------------------------------------------------------------
export function updateElite(b, e, dt) {
  const m = e.em, p = b.player, def = m.def;
  m.st += dt;
  if (e.invuln > 0) e.invuln -= dt;
  if (m.stgLock > 0) m.stgLock -= dt;
  if (m.stg > 0 && m.state !== 'stagger') m.stg = Math.max(0, m.stg - dt * 0.03);
  if (m.vulnT > 0) m.vulnT -= dt;
  if (m.guardCd > 0) m.guardCd -= dt;
  if (m.telCd > 0) m.telCd -= dt;
  if (m.leapCd > 0) m.leapCd -= dt;
  m.burst = Math.max(0, m.burst - dt * e.maxHp * 0.02); // 直近の被ダメージ（防御の構えのきっかけ）
  for (const k in m.cds) if (m.cds[k] > 0) m.cds[k] -= dt;
  const armor = def.armor && m.vulnT <= 0 && m.state !== 'stagger' ? def.armor : 1;
  e.dmgTakenMul = armor * (m.state === 'stagger' ? STAGGER_MUL : 1) * (m.vulnT > 0 ? VULN_MUL : 1) * (m.state === 'guard' ? (def.guardMul || 0.5) : 1);
  e.noTouch = m.state === 'enter' || m.state === 'trans' || m.state === 'stagger' || m.state === 'tele' || m.state === 'leap' || m.state === 'dead' || !!(m.act && m.act.dashing);
  if (m.summons.length) m.summons = m.summons.filter((s) => !s.dead && s.summonOf === e.id);
  updateHover(b, e, dt);

  if (m.state === 'enter') {
    e.enter -= dt;
    if (e.enter <= 0) { e.enter = 0; e.invuln = 0; toIdle(b, e, 0.45); }
    return;
  }
  // 形態の境目（演出中・よろめき中に越えたら、終わってから順番に）。それぞれ 1 回だけ
  const ratio = e.hp / e.maxHp;
  if (!m.p2Done && ratio <= ELITE_PHASE2_AT) { m.p2Done = true; m.queue.push('p2'); }
  if (!m.enrDone && ratio <= ELITE_ENRAGE_AT) { m.enrDone = true; m.queue.push('enrage'); }
  if (m.state === 'trans') {
    m.transT -= dt;
    if (m.transT <= 0) { e.invuln = 0; toIdle(b, e, 0.3); }
    return;
  }
  if (m.queue.length && m.state !== 'stagger' && m.state !== 'tele' && m.state !== 'leap') { startTransition(b, e, m.queue.shift()); return; }
  if (m.state === 'stagger') {
    m.stgT -= dt;
    if (m.stgT <= 0) { m.stg = 0; m.stgLock = STAGGER_LOCK; setAnim(b, e, 'recover', { dur: 0.45 }); toIdle(b, e, 0.5, true); b.emit('eliteStagger', { on: false }); }
    return;
  }
  if (m.state === 'guard') {
    m.guardT -= dt;
    if (m.guardT <= 0) {
      // 構えを解いたら反撃（衝撃波など、足元の円の攻撃。予兆は通常どおり）
      const counter = def.attacks.find((a) => a.kind === 'circle' && a.at === 'self');
      toIdle(b, e, 0.15);
      if (counter) { m.cds[counter.id] = 0; m.want = { a: counter, min: 0, max: 9999 }; }
    }
    return;
  }
  if (m.state === 'tele') { stepTeleport(b, e, dt); return; }
  if (m.state === 'leap') { stepLeap(b, e, dt); return; }
  // 攻撃中
  if (m.act) {
    const a = m.act;
    a.t += dt;
    runTimeline(a);
    if (a.dashing) stepDash(b, e, a, dt);
    if (a.t >= a.recStart && m.state !== 'recovery') m.state = 'recovery';
    else if (a.t >= a.hitT && m.state === 'windup') m.state = 'active';
    if (!e.ea.loop && b.t - e.ea.start > e.ea.dur) {
      // 動作が終わった：めまい（ダウン）→ 待機。攻撃の途中（後の段の判定待ち）は待機で息をつく
      if (m.state === 'recovery' && a.dizzy && !a.dizzyShown) { a.dizzyShown = true; setAnim(b, e, 'down', { dur: a.dizzy + a.a.recovery * 0.5 }); }
      else setAnim(b, e, 'idle', { loop: true });
    }
    if (a.t >= a.dur) { m.act = null; toIdle(b, e, nextGap(b, e)); }
    return;
  }
  // 移動して次の攻撃を選ぶ
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (Math.abs(dx) > 18) e.face = dx > 0 ? 1 : -1;
  m.gap -= dt;
  // 瞬間移動（リッチ：近づかれたら離れる／深紅の魔王：離れすぎたら背後へ）
  if (def.teleport && m.telCd <= 0 && m.gap > -0.5) {
    const near = def.arch !== 'magic' || def.keep > 200 ? d < 105 : false;
    const far = def.arch === 'magic' && def.keep <= 200 && d > 330;
    if (near || far) { startTeleport(b, e, near ? 'away' : 'behind', near ? null : m.want); return; } // 狙った技があれば、その技が届く位置へ
  }
  // 防御の構え（魔導機兵）：短い時間に大きなダメージを受けたら構える
  if (def.guardMul && m.guardCd <= 0 && m.burst > e.maxHp * 0.035) { startGuard(b, e); return; }
  let mx = 0, my = 0, sp = e.speed * (e.slowF || 1), run = false;
  const want = m.want;
  if (want && m.gap <= 0) {
    // 選んだ攻撃が届く距離まで近づく（離れる）。1.5 秒で届かなければ別の攻撃にする
    m.moveT += dt;
    const inR = d >= want.min && d <= want.max;
    if (inR || m.moveT > 1.6) {
      if (inR) startAttack(b, e, want.a);
      else {
        // 届かなかった：その攻撃は少し選ばない。今の距離で届く攻撃があればそれを出す（追いつけない相手にも攻撃が途切れない）
        m.cds[want.a.id] = Math.max(m.cds[want.a.id] || 0, 1.4);
        const alt = def.attacks.find((a) => a !== want.a && a.id !== m.last && available(b, e, a) && inRange(a, m, d));
        if (alt) startAttack(b, e, alt); else m.gap = 0.1;
      }
      m.want = null; m.moveT = 0;
      if (m.act) return;
    } else {
      // 間合いを詰める技（跳躍・疾駆・滑空。ダメージは無い）：逃げ続ける相手に追いつけないとき
      if (d > want.max + 50 && m.moveT > 0.6 && m.leapCd <= 0 && def.arch !== 'magic' && def.arch !== 'summoner') { startLeap(b, e, want, d); return; }
      // 瞬間移動できる魔法型（深紅の魔王）：近接の技を狙って届かなければ、背後へ跳ぶ
      if (def.teleport && def.arch === 'magic' && d > want.max + 50 && m.moveT > 0.6 && m.telCd <= 0) { startTeleport(b, e, 'behind', want); return; }
      const dir = d > want.max ? 1 : -1;
      mx = dx / d * dir; my = dy / d * dir;
      const close = want.a.kind === 'cone' || want.a.kind === 'arc' || want.a.at === 'self';
      // 近接の攻撃を選んだら走って詰める（高速型はプレイヤーの移動速度 150 より速い・重装型は遅い）
      if (dir > 0 && (close || d > want.max + 160)) { sp *= (def.arch === 'fast' ? 1.8 : def.arch === 'heavy' || def.arch === 'guard' || def.arch === 'ranged' ? 1.6 : 1.95) * (1 + Math.min(0.3, m.moveT * 0.25)); run = true; }
    }
  } else if (m.gap <= 0) {
    const w = chooseAttack(b, e, d);
    if (w) { m.want = w; m.moveT = 0; } else m.gap = 0.3;
  } else {
    // 次の攻撃までの間：型ごとの間合い（距離を取る・回り込む・にじり寄る）
    const keep = def.keep || (def.arch === 'fast' ? 150 : def.arch === 'flying' ? 170 : 120);
    m.strafeT -= dt;
    if (m.strafeT <= 0) { m.strafeT = 1.2 + b.rng() * 1.4; if (b.rng() < 0.5) m.strafe *= -1; }
    const radial = d > keep * 1.25 ? 1 : d < keep * 0.75 ? -1 : 0;
    const side = def.arch === 'fast' || def.arch === 'magic' || def.arch === 'summoner' || def.arch === 'flying' || def.arch === 'ranged' ? 0.8 : 0.35;
    mx = dx / d * radial - dy / d * m.strafe * side; my = dy / d * radial + dx / d * m.strafe * side;
    const l = Math.hypot(mx, my);
    if (l > 0.01) { mx /= l; my /= l; sp *= radial ? 1 : 0.6; } else { mx = 0; my = 0; }
  }
  const px = e.x, py = e.y;
  e.x += mx * sp * dt; e.y += my * sp * dt;
  clampArena(b, e);
  e.vx = (e.x - px) / Math.max(dt, 1e-3); e.vy = (e.y - py) / Math.max(dt, 1e-3);
  const moving = Math.abs(mx) + Math.abs(my) > 0.01;
  m.state = moving ? 'move' : 'idle';
  const ms = moving ? (run ? 'run' : 'move') : 'idle';
  if (e.ea.act !== ms && (e.ea.loop || b.t - e.ea.start > e.ea.dur)) setAnim(b, e, ms, { loop: true });
}

function toIdle(b, e, gap, keepAnim = false) {
  const m = e.em;
  m.state = 'idle'; m.gap = gap;
  if (!keepAnim) setAnim(b, e, 'idle', { loop: true });
}
function phaseIdx(m) { return m.enraged ? 2 : m.phase >= 2 ? 1 : 0; }
function nextGap(b, e) {
  const m = e.em, def = m.def;
  const k = ELITE_GAP[phaseIdx(m)];
  const arch = def.arch === 'fast' ? 0.85 : def.arch === 'heavy' ? 1.15 : 1;
  if (m.chain) return 0.3; // 第二形態のつなぎ（1 つ目の攻撃 → すぐに 2 つ目）
  return k * arch * (0.8 + b.rng() * 0.4);
}
function clampArena(b, e) {
  const A = b.arena;
  if (!A) return;
  const dx = e.x - A.x, dy = e.y - A.y, d = Math.hypot(dx, dy), R = A.r - e.r * 0.8;
  if (d > R) { e.x = A.x + dx / d * R; e.y = A.y + dy / d * R; }
}
/** 飛行型の高さ（見た目だけ。判定は地面の位置）。急降下の予兆で上がり、突進で地面すれすれへ */
function updateHover(b, e, dt) {
  const m = e.em, base = m.def.fly || 0;
  if (!base) return;
  let target = base + Math.sin(m.st * 3) * 4;
  const a = m.act;
  if (a && a.a.dive) target = a.dashing ? 4 : a.t < a.hitT ? base + 34 * Math.min(1, a.t / Math.max(0.2, a.hitT)) : base;
  if (m.state === 'stagger') target = 6;
  m.hov += (target - m.hov) * Math.min(1, dt * 8);
}

// ------------------------------------------------------------
// 攻撃の選び方：距離・クールダウン・形態・同じ攻撃の連続を避ける
// ------------------------------------------------------------
export function rangeOf(a, G) {
  switch (a.kind) {
    case 'cone': case 'arc': return { min: 0, max: G.r * 0.85 };
    case 'circle': return a.at === 'self' ? { min: 0, max: G.r * 0.9 + PR } : { min: 0, max: 560 };
    case 'cross': return a.at === 'self' ? { min: 0, max: G.len * 0.8 } : { min: 0, max: 560 };
    case 'line': return a.dash ? { min: G.len * 0.2, max: G.len * 0.95 } : { min: 0, max: G.len * 0.92 };
    case 'multi': return { min: 0, max: 560 };
    case 'fan': case 'shot': return { min: 110, max: 560 };
  }
  return { min: 0, max: 560 };
}
function inRange(a, m, d) { const R = rangeOf(a, eliteGeo(a, m.phase, m.enraged)); return d >= R.min && d <= R.max; }
function available(b, e, a) {
  const m = e.em;
  if ((m.cds[a.id] || 0) > 0) return false;
  if (a.summon) { const max = (m.phase >= 2 && a.p2 && a.p2.summon ? a.p2.summon.max : a.summon.max); if (m.summons.length >= max) return false; }
  return true;
}
export function chooseAttack(b, e, d) {
  const m = e.em, def = m.def;
  // 同じ攻撃を続けて出さない（直前の攻撃しか使えないときは、ほかの攻撃のクールダウンが明けるまで間合いを取って待つ）
  const cand = def.attacks.filter((a) => available(b, e, a) && a.id !== m.last);
  if (!cand.length) return null;
  let total = 0;
  const ws = cand.map((a) => {
    const R = rangeOf(a, eliteGeo(a, m.phase, m.enraged));
    const inR = d >= R.min && d <= R.max;
    let w = inR ? 1 : 0.2;
    if (a.ult) w *= m.enraged ? 1.8 : m.phase >= 2 ? 1.25 : 0.9;
    if (m.chain && m.chain === a.id) w *= 4; // 第二形態のつなぎ
    w *= 1 / (1 + (m.used[a.id] || 0) * 0.12);
    total += w;
    return w;
  });
  let r = b.rng() * total;
  let pick = cand[cand.length - 1];
  for (let i = 0; i < cand.length; i++) { r -= ws[i]; if (r <= 0) { pick = cand[i]; break; } }
  const R = rangeOf(pick, eliteGeo(pick, m.phase, m.enraged));
  return { a: pick, min: R.min, max: R.max };
}

// ------------------------------------------------------------
// 攻撃の実行：予兆（＝判定）を出し、予定の時刻に追加の予兆・突進・弾を出す
// ------------------------------------------------------------
export function startAttack(b, e, a) {
  const m = e.em, p = b.player;
  const G = eliteGeo(a, m.phase, m.enraged);
  const esc = escapeOf(a.kind, G);
  const warn = eliteWarn(a.windup, esc);
  const enrMul = m.enraged ? 1.1 : 1;
  const act = {
    a, t: 0, G, warn, hitT: warn, ev: [], dashing: false, dmg: e.atk * a.dmg * enrMul, tgs: [], id: ++m.hits,
    ang: Math.atan2(p.y - e.y, p.x - e.x), tx: p.x, ty: p.y, grp: e.id + ':' + m.hits, hits: [], extraRec: 0, dizzy: 0,
  };
  m.act = act; m.state = 'windup'; m.last = a.id; m.lastA = a; m.used[a.id] = (m.used[a.id] || 0) + 1;
  m.cds[a.id] = a.cd * (m.enraged ? 0.8 : 1);
  // 第二形態のつなぎ：1 つ目の攻撃のあとは 2 つ目へ（コンボの変化）
  m.chain = m.phase >= 2 && a === m.def.attacks[0] ? m.def.attacks[1].id : null;
  if (Math.abs(Math.cos(act.ang)) > 0.12) e.face = Math.cos(act.ang) >= 0 ? 1 : -1;
  if (a.ult) b.emit('eliteUlt', { name: a.name, warn });
  b.emit('sfx', { name: a.ult ? 'warning' : 'magic' });
  BUILD[a.kind](b, e, act);
  const lastHit = Math.max(act.hitT, ...act.ev.filter((v) => v.hit).map((v) => v.t));
  act.recStart = lastHit + (a.active || 0.22) + act.extraRec;
  act.dizzy = act.dizzy || 0;
  act.dur = act.recStart + a.recovery + act.dizzy;
  setAnim(b, e, a.motion, { dur: act.hitT + Math.min(0.45, a.recovery * 0.6), hit: act.hitT, hf: a.hitF || 0 });
  return act;
}
function runTimeline(act) {
  for (const v of act.ev) if (!v.done && act.t >= v.t) { v.done = true; if (v.fn) v.fn(); }
}
function at(act, t, fn, hit = false) { act.ev.push({ t, fn, hit }); }
function hitAt(act, t) { act.ev.push({ t, hit: true }); }
/** もう一度その攻撃の動作を再生し、t 秒後に当たるコマが来るようにする（連撃・2 発目以降） */
function replay(b, e, act, t) {
  const a = act.a;
  setAnim(b, e, a.motion, { dur: t + Math.min(0.4, a.recovery * 0.5), hit: t, hf: a.hitF || 0 });
}
/**
 * 次の判定 nextHit に合わせて動作をもう一度再生する予定を入れる。前の判定 prevHit の「当たるコマ」を見せてから
 *   （少し後に）始める。間が短い連続（0.2 秒未満）は同じ動作のまま（動作が途中で巻き戻って見えないように）
 */
function replayAt(b, e, act, prevHit, nextHit) {
  const gap = nextHit - prevHit;
  if (gap < 0.2) return;
  const t = prevHit + Math.min(0.12, gap * 0.3);
  at(act, t, () => replay(b, e, act, nextHit - t));
}

/** 予兆を出す（判定と同じ形）。owner を付けて、倒れたとき・形態変化のときにまとめて消す */
function tele(b, e, o) {
  const m = e.em, def = m.def;
  for (const k in o) if (o[k] === undefined) delete o[k];
  const ult = !!(m.act && m.act.a.ult);
  const tg = b.addTelegraph(Object.assign({
    owner: e.id, elite: true, cap: ELITE_HIT_CAP, color: (m.act && m.act.a.color) || (ult ? COL.ult : COL.tele), burstColor: def.c2, ult,
    sfx: def.elem === 'ice' ? 'ice' : def.elem === 'fire' ? 'fire' : def.elem === 'dark' ? 'dark' : def.elem === 'thunder' ? 'thunder' : 'explode',
  }, o));
  if (m.act) m.act.tgs.push(tg);
  return tg;
}
function statusOf(a) {
  if (!a.status) return undefined;
  return (bb) => applyPlayerStatus(bb, a.status, bb.boss && bb.boss.eliteMon ? bb.boss : null);
}
function floorAt(b, e, x, y, f, baseR) {
  if (!f || e.dead) return;
  const r = f.r <= 1 ? (baseR || 60) * f.r : f.r;
  addFloor(b, e, { x, y, r, life: f.life, kind: f.kind, dps: e.atk * (f.dps || 0), slow: f.slow || 0 });
}
function aimNow(b, e) { return Math.atan2(b.player.y - e.y, b.player.x - e.x); }

const BUILD = {
  /** 扇：連撃（hits）は 1 発ごとに狙い直す（2 発目以降の予兆は前の予兆が出ている間に出る）。p2.follow＝前方に追撃の円 */
  cone(b, e, act) {
    const a = act.a, G = act.G, m = e.em;
    const p2 = m.phase >= 2 ? a.p2 || {} : {}, en = m.enraged ? a.enr || {} : {};
    const hits = en.hits || p2.hits || a.hits || 1;
    const gap = p2.hitGap || a.hitGap || 0.38;
    const offs = a.offs || [];
    const esc = escapeOf('cone', G);
    let prevHit = act.warn;
    for (let i = 0; i < hits; i++) {
      const t0 = i * gap;
      const warn = i === 0 ? act.warn : Math.max(minWarn(esc), prevHit - t0 + 0.2);
      const hitT = t0 + warn;
      const mk = () => {
        const ang = i === 0 ? act.ang : aimNow(b, e) + (offs[i] || 0);
        if (i > 0 && Math.abs(Math.cos(ang)) > 0.12) e.face = Math.cos(ang) >= 0 ? 1 : -1;
        const fl = en.floor || p2.floor;
        const tg = tele(b, e, { shape: 'cone', x: e.x, y: e.y, ang, r: G.r, half: G.half, warn, dmg: act.dmg * (i ? 0.85 : 1), active: a.active, onHit: statusOf(a), art: a.art,
          onFire: fl ? () => floorAt(b, e, tg.x + Math.cos(ang) * G.r * 0.55, tg.y + Math.sin(ang) * G.r * 0.55, fl) : undefined });
      };
      if (i === 0) mk(); else at(act, t0, mk);
      if (i > 0) { hitAt(act, hitT); replayAt(b, e, act, prevHit, hitT); }
      prevHit = hitT;
    }
    // 追撃（大斧の振り下ろし）：扇の先に小さな円。最初から表示する
    if (p2.follow) {
      const f = p2.follow, r = f.r;
      const warn = Math.max(act.warn + 0.4, minWarn(escapeOf('circle', { r })));
      tele(b, e, { shape: 'circle', x: e.x + Math.cos(act.ang) * f.dist, y: e.y + Math.sin(act.ang) * f.dist, r, warn, dmg: act.dmg * 0.8, active: 0.2, art: 'ground_smash' });
      hitAt(act, warn);
    }
  },
  /** 円：足元 or 狙った位置。p2.ring＝外側の輪（最初から表示）、extra＝プレイヤーの周りに小さな円、echo＝同じ場所がもう一度 */
  circle(b, e, act) {
    const a = act.a, G = act.G, m = e.em;
    const p2 = m.phase >= 2 ? a.p2 || {} : {}, en = m.enraged ? a.enr || {} : {};
    const self = a.at === 'self';
    const cx = self ? e.x : act.tx, cy = self ? e.y : act.ty;
    const fl = p2.floor || a.floor;
    const tg = tele(b, e, { shape: 'circle', x: cx, y: cy, r: G.r, warn: act.warn, dmg: act.dmg, active: a.active, pull: a.pull || 0, onHit: statusOf(a), art: a.art,
      onFire: () => { if (fl) floorAt(b, e, tg.x, tg.y, fl, G.r); } });
    const ring = en.ring ? en : p2.ring ? p2 : null;
    if (ring) {
      const warn = act.warn + ring.delay;
      tele(b, e, { shape: 'ring', x: cx, y: cy, r1: ring.ring[0], r2: ring.ring[1], warn, dmg: act.dmg * 0.7, active: 0.22, art: a.art });
      hitAt(act, warn);
    }
    // 地割れ（第二形態）：中心から放射状の細い直線。最初から表示し、円より少し遅れて当たる（1 本はプレイヤーの方向）
    const ck = p2.cracks;
    if (ck && self) {
      const warn = act.warn + (ck.delay || 0.4);
      for (let i = 0; i < ck.n; i++) {
        tele(b, e, { shape: 'rect', x: cx, y: cy, ang: act.ang + i * TAU / ck.n, len: ck.len, w: ck.w, warn, dmg: act.dmg * 0.6, active: 0.2, art: 'ground_smash', group: act.grp + ':c' });
      }
      hitAt(act, warn);
    }
    const ex = en.extra || p2.extra;
    if (ex) {
      for (let i = 0; i < ex.n; i++) {
        const t0 = act.warn * 0.3 + i * 0.12;
        const warn = Math.max(0.8, minWarn(escapeOf('circle', { r: ex.r })));
        at(act, t0, () => {
          const q = b.player, an = (i / ex.n) * TAU + m.st;
          tele(b, e, { shape: 'circle', x: q.x + Math.cos(an) * ex.dist, y: q.y + Math.sin(an) * ex.dist, r: ex.r, warn, dmg: act.dmg * 0.6, active: 0.2, art: a.art, group: act.grp + ':x' });
        });
        hitAt(act, t0 + warn);
      }
    }
    if (en.echo) { at(act, act.warn, () => echo(b, e, tg, en.echo)); hitAt(act, act.warn + Math.max(en.echo, minWarn(escapeOf('circle', G)))); }
  },
  /** 十字：中心から 4 本の腕。p2.xcross＝斜めの十字（最初から表示し、少し遅れて当たる） */
  cross(b, e, act) {
    const a = act.a, G = act.G, m = e.em;
    const p2 = m.phase >= 2 ? a.p2 || {} : {}, en = m.enraged ? a.enr || {} : {};
    const self = a.at === 'self';
    const cx = self ? e.x : act.tx, cy = self ? e.y : act.ty;
    const ang = self ? act.ang : 0;
    const tg = tele(b, e, { shape: 'cross', x: cx, y: cy, ang, len: G.len, w: G.w, warn: act.warn, dmg: act.dmg, active: a.active, onHit: statusOf(a), art: a.art });
    const xd = en.xcross || p2.xcross;
    if (xd) {
      const warn = act.warn + xd;
      tele(b, e, { shape: 'cross', x: cx, y: cy, ang: ang + Math.PI / 4, len: G.len, w: G.w, warn, dmg: act.dmg * 0.85, active: a.active, art: a.art });
      hitAt(act, warn);
    }
    if (en.echo) { at(act, act.warn, () => echo(b, e, tg, en.echo + (xd || 0))); hitAt(act, act.warn + Math.max(en.echo + (xd || 0), minWarn(escapeOf('cross', G)))); }
  },
  /** 直線：突進（dash）は予兆の線の上を本体が走る。ビーム・突きはその場から。sweep＝回転して薙ぐ（片ごとに遅れて当たる） */
  line(b, e, act) {
    const a = act.a, G = act.G, m = e.em;
    const p2 = m.phase >= 2 ? a.p2 || {} : {}, en = m.enraged ? a.enr || {} : {};
    const esc = escapeOf('line', G);
    if (a.dash) {
      const dashes = en.dashes || p2.dashes || 1;
      let t0 = 0;
      for (let i = 0; i < dashes; i++) {
        const warn = i === 0 ? act.warn : minWarn(esc) + 0.1;
        const last = i === dashes - 1;
        const mk = () => {
          const ang = i === 0 ? act.ang : aimNow(b, e);
          if (Math.abs(Math.cos(ang)) > 0.12) e.face = Math.cos(ang) >= 0 ? 1 : -1;
          const tg = tele(b, e, { shape: 'rect', x: e.x, y: e.y, ang, len: G.len, w: G.w, warn, dmg: act.dmg, active: a.active, onHit: statusOf(a), art: null, group: act.grp + ':d' + i });
          if (i > 0) setAnim(b, e, 'run', { loop: true });
          at(act, act.t + warn, () => {
            act.dashing = true; act.dx0 = e.x; act.dy0 = e.y; act.dAng = ang; act.dT = 0; act.dLen = G.len - e.r * 0.3;
            if (a.floor) for (let k = 1; k <= (a.floor.along || 1); k++) {
              const f = k / ((a.floor.along || 1) + 1);
              floorAt(b, e, tg.x + Math.cos(ang) * G.len * f, tg.y + Math.sin(ang) * G.len * f, a.floor);
            }
            if (en.cracks) at(act, act.t + DASH_DUR, () => echo(b, e, tg, en.cracks));
          });
          // 急降下の着地で聖光が弾ける（最初から表示）
          if (p2.endBurst && last) {
            const r = p2.endBurst, w2 = Math.max(warn + DASH_DUR + 0.1, minWarn(escapeOf('circle', { r })));
            tele(b, e, { shape: 'circle', x: e.x + Math.cos(ang) * G.len, y: e.y + Math.sin(ang) * G.len, r, warn: w2, dmg: act.dmg * 0.7, active: 0.2, art: 'holy_burst' });
          }
        };
        if (i === 0) mk(); else at(act, t0, mk);
        if (i > 0) hitAt(act, t0 + warn);
        if (p2.endBurst && last) hitAt(act, t0 + Math.max(warn + DASH_DUR + 0.1, minWarn(escapeOf('circle', { r: p2.endBurst }))));
        if (en.cracks) hitAt(act, t0 + warn + DASH_DUR + Math.max(en.cracks, minWarn(esc)));
        t0 += warn + DASH_DUR + 0.25;
      }
      act.extraRec = DASH_DUR;
      if (a.dizzy) act.dizzy = a.dizzy; // 突進のあとのめまい（反撃のチャンス）
      return;
    }
    const sw = en.sweep || p2.sweep;
    if (sw) {
      // 回転ビーム：片を順番に。最初から全部表示し、1 回しか当たらない
      const dir = act.id % 2 ? 1 : -1;
      for (let i = 0; i < sw.n; i++) {
        const ang = act.ang + dir * (i - (sw.n - 1) / 2) * sw.step;
        const warn = act.warn + i * SWEEP_STEP * 1.6;
        tele(b, e, { shape: 'rect', x: e.x, y: e.y, ang, len: G.len, w: G.w, warn, dmg: act.dmg, active: 0.18, onHit: statusOf(a), art: a.art, group: act.grp + ':sw' });
        hitAt(act, warn);
      }
      return;
    }
    tele(b, e, { shape: 'rect', x: e.x, y: e.y, ang: act.ang, len: G.len, w: G.w, warn: act.warn, dmg: act.dmg, active: a.active, onHit: statusOf(a), art: a.art });
    // 二連射・二度突き：1 発目のあと、狙い直してもう 1 本
    const again = p2.again || p2.twin;
    if (again) {
      const t0 = act.warn * 0.5 + again * 0.3;
      const warn = Math.max(minWarn(esc), act.warn - t0 + again);
      at(act, t0, () => { const ang = aimNow(b, e); tele(b, e, { shape: 'rect', x: e.x, y: e.y, ang, len: G.len, w: G.w, warn, dmg: act.dmg * 0.85, active: a.active, onHit: statusOf(a), art: a.art }); });
      hitAt(act, t0 + warn);
      replayAt(b, e, act, act.warn, t0 + warn);
    }
  },
  /** 複数円：プレイヤーとその周り・一列・散らばり。seq で順番に着弾。waves で狙い直してもう一度 */
  multi(b, e, act) {
    const a = act.a, G = act.G, m = e.em;
    const p2 = m.phase >= 2 ? a.p2 || {} : {}, en = m.enraged ? a.enr || {} : {};
    const waves = en.waves || p2.waves || 1;
    const lines = en.lines || p2.lines || 1;
    const seq = a.seq || 0;
    const esc = escapeOf('multi', G);
    const sm = m.phase >= 2 && p2.summon ? p2.summon : a.summon;
    let last = 0;
    for (let w = 0; w < waves; w++) {
      const t0 = w === 0 ? 0 : act.warn + (w - 1) * act.warn * 0.7 + 0.3;
      const warnW = w === 0 ? act.warn : Math.max(minWarn(esc), a.windup * 0.8);
      const grp = act.grp + ':w' + w;
      const mk = () => {
        const q = b.player;
        const px = w === 0 ? act.tx : q.x, py = w === 0 ? act.ty : q.y;
        const pts = multiPoints(b, e, a, G, px, py, lines);
        pts.forEach((pt, i) => {
          const delay = i * seq;
          tele(b, e, { shape: 'circle', x: pt[0], y: pt[1], r: G.r, warn: warnW + delay, dmg: act.dmg, active: 0.22, onHit: statusOf(a), art: a.art, group: grp,
            color: sm ? COL.summon : undefined,
            onFire: (bb) => {
              if (e.dead || m.state === 'dead') return;
              if (a.floor) floorAt(bb, e, pt[0], pt[1], a.floor, G.r);
              if (sm && m.summons.length < sm.max) {
                const s = bb.spawnEnemy(sm.id, pt[0], pt[1], { force: true });
                if (s) { s.summonOf = e.id; m.summons.push(s); bb.addFx({ type: 'puff', x: pt[0], y: pt[1], r: 26, life: 0.45, color: m.def.c2 }); }
              }
            } });
        });
      };
      const n = G.n * lines;
      if (w === 0) mk(); else { at(act, t0, mk); at(act, t0, () => replay(b, e, act, warnW)); }
      for (let i = 0; i < n; i++) hitAt(act, t0 + warnW + i * seq);
      last = Math.max(last, t0 + warnW + (n - 1) * seq);
    }
    // 魔王の魔弾：最後に本体の周りの輪
    if (en.ring) {
      const warn = Math.max(last + 0.35, minWarn(escapeOf('ring', { r1: en.ring[0], r2: en.ring[1] })));
      tele(b, e, { shape: 'ring', x: e.x, y: e.y, r1: en.ring[0], r2: en.ring[1], warn, dmg: act.dmg * 0.7, active: 0.22, art: a.art });
      hitAt(act, warn);
    }
    // 噴出のあと、装甲が崩れて被ダメージが増える（溶岩ゴーレム）
    if (a.vuln) at(act, last + 0.1, () => { if (!e.dead) { m.vulnT = a.vuln; b.emit('eliteWeak', { on: true, t: a.vuln }); } });
  },
  /** 円弧（回転型）：扇を順番に出して薙ぎ払う。全部を最初から表示し、まとめて 1 回だけ当たる。p2.back＝折り返し */
  arc(b, e, act) {
    const a = act.a, G = act.G, m = e.em;
    const p2 = m.phase >= 2 ? a.p2 || {} : {};
    const n = G.n, slice = G.half * 2 / n;
    const dir = act.id % 2 ? 1 : -1;
    const sweep = (k, base, grp) => {
      for (let i = 0; i < n; i++) {
        const j = k ? n - 1 - i : i;
        const ang = act.ang + dir * (-G.half + (j + 0.5) * slice);
        const warn = base + i * SWEEP_STEP;
        tele(b, e, { shape: 'cone', x: e.x, y: e.y, ang, r: G.r, half: slice / 2 + 0.02, warn, dmg: act.dmg, active: 0.16, onHit: statusOf(a), art: i === n - 1 ? a.art : null, group: grp });
        hitAt(act, warn);
      }
    };
    sweep(0, act.warn, act.grp + ':a');
    if (p2.back) sweep(1, act.warn + n * SWEEP_STEP + 0.35, act.grp + ':b');
  },
  /** 扇形弾：扇に並んだ弾。軌道を予兆として描き、予兆の終わりに弾がその上を飛ぶ。enr.volleys で狙い直してもう一度 */
  fan(b, e, act) {
    const a = act.a, G = act.G, m = e.em;
    const en = m.enraged ? a.enr || {} : {};
    const volleys = en.volleys || a.volleys || 1;
    let prevHit = act.warn;
    for (let v = 0; v < volleys; v++) {
      const t0 = v * 0.6;
      const warn = v === 0 ? act.warn : Math.max(minWarn(escapeOf('fan', G)), 0.7);
      const mk = () => {
        const ang = v === 0 ? act.ang : aimNow(b, e);
        const paths = [];
        for (let i = 0; i < G.n; i++) {
          const off = (i - (G.n - 1) / 2) * G.step;
          paths.push(straightPath(e.x, e.y, ang + off, G.speed, G.life));
        }
        fireLanes(b, e, act, paths, warn, G);
      };
      if (v === 0) mk(); else { at(act, t0, mk); replayAt(b, e, act, prevHit, t0 + warn); prevHit = t0 + warn; }
      hitAt(act, t0 + warn);
    }
  },
  /** 直線弾：まっすぐ飛ぶ弾（n 本を平行に）。volleys 回、狙い直して撃つ */
  shot(b, e, act) {
    const a = act.a, G = act.G, m = e.em;
    const en = m.enraged ? a.enr || {} : {};
    const volleys = en.volleys || a.volleys || 1;
    const vg = a.volleyGap || 0.4;
    let prevHit = act.warn;
    for (let v = 0; v < volleys; v++) {
      const t0 = v * vg;
      const warn = v === 0 ? act.warn : Math.max(minWarn(escapeOf('shot', G)), 0.62);
      const mk = () => {
        const ang = v === 0 ? act.ang : aimNow(b, e);
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        const paths = [];
        for (let i = 0; i < G.n; i++) {
          const off = (i - (G.n - 1) / 2) * G.gap;
          paths.push(straightPath(e.x + nx * off, e.y + ny * off, ang, G.speed, G.life));
        }
        fireLanes(b, e, act, paths, warn, G);
      };
      if (v === 0) mk(); else { at(act, t0, mk); replayAt(b, e, act, prevHit, t0 + warn); prevHit = t0 + warn; }
      hitAt(act, t0 + warn);
    }
  },
};

/** 複数円の位置（予兆を出す瞬間に決める） */
function multiPoints(b, e, a, G, px, py, lines) {
  const pts = [];
  if (a.pattern === 'line') {
    const base = Math.atan2(py - e.y, px - e.x);
    for (let l = 0; l < lines; l++) {
      const ang = base + (l - (lines - 1) / 2) * 0.42;
      for (let i = 0; i < G.n; i++) { const d = 70 + i * G.spacing; pts.push([e.x + Math.cos(ang) * d, e.y + Math.sin(ang) * d]); }
    }
    return pts;
  }
  pts.push([px, py]);
  if (a.pattern === 'scatter') {
    // プレイヤーの周り 170px 以内に散らす（円どうしは重ならない）
    let guard = 0;
    while (pts.length < G.n && guard++ < 200) {
      const an = b.rng() * TAU, d = 60 + b.rng() * 110;
      const x = px + Math.cos(an) * d, y = py + Math.sin(an) * d;
      if (pts.every((q) => (q[0] - x) ** 2 + (q[1] - y) ** 2 >= (G.r * 2.1) ** 2)) pts.push([x, y]);
    }
    return pts;
  }
  const rot = b.rng() * TAU;
  for (let i = 1; i < G.n; i++) {
    const an = rot + (i - 1) / (G.n - 1) * TAU;
    pts.push([px + Math.cos(an) * G.dist, py + Math.sin(an) * G.dist]);
  }
  return pts;
}
/** まっすぐ進む弾の軌道（点の列。giantAI の pathPos と同じ PATH_DT） */
export function straightPath(x, y, ang, speed, life) {
  const pts = [];
  const vx = Math.cos(ang) * speed, vy = Math.sin(ang) * speed;
  const steps = Math.ceil(life / PATH_DT);
  for (let s = 0; s <= steps; s++) pts.push([x + vx * s * PATH_DT, y + vy * s * PATH_DT]);
  return pts;
}
/** 弾の軌道を予兆として出し、予兆の終わりにその上を弾が飛ぶ */
function fireLanes(b, e, act, paths, warn, G) {
  const a = act.a, m = e.em;
  for (const pts of paths) tele(b, e, { shape: 'path', x: pts[0][0], y: pts[0][1], pts, w: G.r * 2, warn, dmg: 0, hit: false, color: COL.lane, active: 0.4 });
  at(act, act.t + warn, () => {
    if (e.dead || m.state === 'dead') return;
    for (const pts of paths) {
      const bl = b.addEBullet(pts[0][0], pts[0][1], 0, 0, act.dmg, { r: G.r, life: (pts.length - 1) * PATH_DT, color: m.def.c2, kind: a.bullet || 'orb', cap: ELITE_HIT_CAP });
      bl.path = pts; bl.owner = e.id; bl.status = a.status || null;
      if (a.floorEnd) bl.onEnd = (bb) => floorAt(bb, e, bl.x, bl.y, a.floorEnd);
    }
    b.emit('sfx', { name: 'shoot' });
  });
}
/** 同じ場所がもう一度（地割れ・残光）。新しい予兆を出してから。倒れたあとは出さない */
function echo(b, e, tg, delay) {
  if (e.dead || !e.em || e.em.state === 'dead') return;
  const esc = tg.shape === 'circle' ? escapeOf('circle', tg) : tg.shape === 'cross' ? escapeOf('cross', tg) : tg.shape === 'rect' ? escapeOf('line', tg) : 0.6;
  tele(b, e, { shape: tg.shape, x: tg.x, y: tg.y, r: tg.r, ang: tg.ang, len: tg.len, w: tg.w, warn: Math.max(delay, minWarn(esc)), dmg: tg.dmg * 0.75, active: 0.2, color: '#5af0ff', echo: true, art: tg.art });
}

// ------------------------------------------------------------
// 突進・瞬間移動・防御の構え
// ------------------------------------------------------------
function stepDash(b, e, a, dt) {
  a.dT += dt;
  const k = Math.min(1, a.dT / DASH_DUR);
  const ease = 1 - (1 - k) * (1 - k);
  const px = e.x, py = e.y;
  e.x = a.dx0 + Math.cos(a.dAng) * a.dLen * ease;
  e.y = a.dy0 + Math.sin(a.dAng) * a.dLen * ease;
  e.vx = (e.x - px) / Math.max(dt, 1e-3); e.vy = (e.y - py) / Math.max(dt, 1e-3);
  clampArena(b, e);
  if (k >= 1) { a.dashing = false; e.vx = 0; e.vy = 0; if (a.dizzy && a.a.dizzy && a.t > a.recStart - DASH_DUR - 0.05) { e.em.vulnT = Math.max(e.em.vulnT, a.dizzy); b.emit('eliteWeak', { on: true, t: a.dizzy, dizzy: true }); } }
}

// ------------------------------------------------------------
// 間合いを詰める技（攻撃ではない・ダメージは無い）
//   重い型・近接型は跳躍（放物線）、高速型・遠距離型は疾駆、飛行型は滑空。プレイヤーの手前（狙った攻撃の届く距離の 6 割）に降り、
//   続けてその攻撃の予兆を出す（予兆の長さはいつもどおり）。降りる位置はプレイヤーに重ならない。
// ------------------------------------------------------------
const LEAP_CD = [4.2, 3.4, 2.8];
function startLeap(b, e, want, d) {
  const m = e.em, def = m.def, p = b.player;
  const dx = p.x - e.x, dy = p.y - e.y;
  const stop = Math.max(e.r + 34, Math.min(140, want.max * 0.6));
  const dist = Math.max(0, Math.min(d - stop, 330));
  const kind = def.fly ? 'glide' : def.arch === 'fast' || def.arch === 'ranged' ? 'dash' : 'jump'; // 遠距離型は滑るように詰めて触手で払い、また離れる
  const dur = kind === 'jump' ? 0.62 : kind === 'dash' ? 0.4 : 0.5;
  m.leap = { t: 0, dur, sx: e.x, sy: e.y, tx: e.x + dx / d * dist, ty: e.y + dy / d * dist, kind, stop, maxD: 360 };
  m.state = 'leap';
  m.leapCd = LEAP_CD[phaseIdx(m)];
  if (Math.abs(dx) > 18) e.face = dx > 0 ? 1 : -1;
  setAnim(b, e, kind === 'jump' ? 'move' : 'run', { loop: true });
  b.emit('sfx', { name: 'dash' });
  if (kind === 'jump') b.addFx({ type: 'ring', x: e.x, y: e.y + e.r * 0.6, r0: e.r * 0.5, r1: e.r * 1.6, life: 0.3, color: '#d8c8a8' });
}
function stepLeap(b, e, dt) {
  const m = e.em, L = m.leap;
  if (!L) { toIdle(b, e, 0); return; }
  L.t += dt;
  // 降りる位置は今のプレイヤーの手前（跳んでいる間に逃げても、手前に降りる。重なりはしない）
  const p = b.player, ddx = p.x - L.sx, ddy = p.y - L.sy, dd = Math.hypot(ddx, ddy) || 1;
  const dist = Math.max(0, Math.min(dd - L.stop, L.maxD));
  L.tx = L.sx + ddx / dd * dist; L.ty = L.sy + ddy / dd * dist;
  const k = Math.min(1, L.t / L.dur);
  const s = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const px = e.x, py = e.y;
  e.x = L.sx + (L.tx - L.sx) * s; e.y = L.sy + (L.ty - L.sy) * s;
  clampArena(b, e);
  e.vx = (e.x - px) / Math.max(dt, 1e-3); e.vy = (e.y - py) / Math.max(dt, 1e-3);
  m.jumpH = L.kind === 'jump' ? Math.sin(k * Math.PI) * 54 : 0;
  if (k >= 1) {
    m.jumpH = 0; m.leap = null; e.vx = 0; e.vy = 0;
    m.state = 'idle'; m.moveT = 0; // 狙っていた攻撃（m.want）へそのまま続ける
    if (L.kind === 'jump') {
      b.addFx({ type: 'ring', x: e.x, y: e.y + e.r * 0.6, r0: e.r * 0.6, r1: e.r * 2.4, life: 0.4, color: '#d8c8a8' });
      b.emit('shake', { amt: 4 });
      b.emit('sfx', { name: 'quake' });
    }
    setAnim(b, e, 'idle', { loop: true });
  }
}

/** 瞬間移動：消える（0.35 秒）→ 移動 → 現れる（0.35 秒）。行き先には印だけ（ダメージなし）。消えている間は接触ダメージなし */
function startTeleport(b, e, mode, want = null) {
  const m = e.em, p = b.player;
  const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
  let ang, dist;
  if (mode === 'away') { ang = Math.atan2(dy, dx) + (b.rng() - 0.5) * 1.6; dist = (m.def.keep || 220) + 20; }
  else { ang = Math.atan2(-dy, -dx) + (b.rng() - 0.5) * 1.0; dist = want ? Math.max(e.r + 40, Math.min(150, want.max * 0.75)) : 150; } // 背後へ（狙った攻撃があれば届く距離まで）
  // 狙った技へ詰めるときは、消えている 0.35 秒のあいだにプレイヤーが進む先を基準にする（行き先の印は先に出る）
  const lead = mode !== 'away' && want && p.moving ? 55 : 0;
  let tx = p.x + p.dirX * lead + Math.cos(ang) * dist, ty = p.y + p.dirY * lead + Math.sin(ang) * dist;
  const A = b.arena;
  if (A) { const ax = tx - A.x, ay = ty - A.y, ad = Math.hypot(ax, ay), R = A.r - e.r; if (ad > R) { tx = A.x + ax / ad * R; ty = A.y + ay / ad * R; } }
  m.tel = { t: 0, x0: e.x, y0: e.y, tx, ty, moved: false };
  m.state = 'tele'; m.telCd = mode === 'away' ? 6 : want ? 3.4 : 7.5; m.want = want; m.moveT = 0; // 狙った技へ詰める瞬間移動は短い間隔で
  setAnim(b, e, 'teleport', { dur: 0.7 });
  b.addFx({ type: 'ring', x: tx, y: ty, r0: 8, r1: 46, life: 0.7, color: m.def.c2 });
  b.emit('sfx', { name: 'magic' });
  void d;
}
function stepTeleport(b, e, dt) {
  const m = e.em, T = m.tel;
  T.t += dt;
  e.alpha = T.t < 0.35 ? 1 - T.t / 0.35 : Math.min(1, (T.t - 0.35) / 0.35);
  if (!T.moved && T.t >= 0.35) {
    T.moved = true; e.x = T.tx; e.y = T.ty;
    b.addFx({ type: 'puff', x: e.x, y: e.y, r: 40, life: 0.4, color: m.def.c2 });
    e.face = b.player.x >= e.x ? 1 : -1;
    // 狙った技が届く位置に現れたら、そのまま技の予兆へ（予兆の長さはいつもどおり。行き先の印は 0.35 秒前から出ている）
    const W = m.want, d = Math.hypot(b.player.x - e.x, b.player.y - e.y);
    if (W && d >= W.min && d <= W.max && available(b, e, W.a)) {
      e.alpha = 1; m.tel = null; m.state = 'idle'; m.gap = 0;
      startAttack(b, e, W.a);
      m.want = null; m.moveT = 0;
      return;
    }
  }
  if (T.t >= 0.7) { e.alpha = 1; m.tel = null; toIdle(b, e, m.want ? 0.1 : 0.25); }
}
function startGuard(b, e) {
  const m = e.em;
  m.state = 'guard'; m.guardT = 1.6; m.guardCd = 9; m.want = null; m.burst = 0;
  setAnim(b, e, 'guard', { dur: 1.6 });
  b.emit('eliteGuard', { on: true });
  b.addFx({ type: 'ring', x: e.x, y: e.y - e.r, r0: e.r, r1: e.r * 1.8, life: 0.4, color: '#9fe8ff' });
}

// ------------------------------------------------------------
// 形態変化・怒り（1 回だけ。演出中はプレイヤーも無敵）
// ------------------------------------------------------------
/** その強敵の予兆・敵弾・予約をすべて消す（床は残す：倒れたときは engine が消す） */
export function clearEliteOwned(b, e) {
  b.telegraphs = b.telegraphs.filter((t) => t.owner !== e.id);
  b.ebullets = b.ebullets.filter((x) => x.owner !== e.id);
}
function cancelAction(b, e) {
  const m = e.em;
  m.act = null; m.want = null; m.chain = null;
  e.alpha = 1; m.tel = null;
  clearEliteOwned(b, e);
}
function startTransition(b, e, kind) {
  const m = e.em, p = b.player;
  cancelAction(b, e);
  b.ebullets.length = 0; b.telegraphs.length = 0; // 雑魚の弾・予兆も消す（演出中の不公平な被弾を防ぐ）
  const dur = kind === 'p2' ? 1.35 : 1.1;
  m.state = 'trans'; m.transT = dur;
  e.invuln = dur;
  p.iframes = Math.max(p.iframes, dur + 0.5);
  if (b.pst) b.pst.frozenT = 0;
  // 近すぎるプレイヤーを押し戻す（ダメージは無し）
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, R = e.r + 90;
  if (d < R) { p.x = e.x + dx / d * R; p.y = e.y + dy / d * R; }
  if (kind === 'p2') {
    m.phase = 2;
    for (const k in m.cds) m.cds[k] = Math.min(m.cds[k], 0.6);
    setAnim(b, e, 'phase2', { dur });
    b.emit('elitePhase', { phase: 2, name: m.def.phase2.name, effect: m.def.phase2.effect, boss: e.bossId });
  } else {
    m.enraged = true;
    setAnim(b, e, 'enrage', { dur });
    b.emit('eliteEnrage', { boss: e.bossId });
  }
  b.emit('shake', { amt: 10 });
  b.addFx({ type: 'ring', x: e.x, y: e.y, r0: e.r, r1: e.r * 4.5, life: 0.7, color: kind === 'p2' ? m.def.aura : '#ff2a3a' });
  b.emit('sfx', { name: 'warning' });
}

// ------------------------------------------------------------
// 被弾・よろめき・撃破
// ------------------------------------------------------------
export function eliteOnHit(b, e, dmg) {
  const m = e.em;
  if (!m || m.state === 'dead') return;
  m.burst += dmg;
  if ((m.state === 'idle' || m.state === 'move') && dmg > e.maxHp * 0.012 && b.t - m.hurtAt > 2.2) { m.hurtAt = b.t; setAnim(b, e, 'hurt', { dur: 0.35 }); }
  if (m.state === 'enter' || m.state === 'trans' || m.state === 'stagger' || m.state === 'guard' || m.state === 'tele' || m.state === 'leap' || m.stgLock > 0) return;
  m.stg += dmg / e.maxHp / STAGGER_AT * (m.state === 'recovery' ? 1.6 : 1);
  if (m.stg >= 1) {
    m.stg = 1;
    cancelAction(b, e);
    m.state = 'stagger'; m.stgT = STAGGER_TIME;
    setAnim(b, e, 'down', { dur: STAGGER_TIME });
    b.emit('eliteStagger', { on: true, t: STAGGER_TIME });
    b.emit('shake', { amt: 6 });
    b.addFx({ type: 'ring', x: e.x, y: e.y - e.r, r0: 16, r1: e.r * 2.2, life: 0.45, color: '#ffffff' });
  }
}
/** 撃破：すべての攻撃・召喚を止め、死体（死亡 → 消滅の演出）を残す。報酬は engine の onEliteDeath（1 回だけ） */
export function eliteOnDeath(b, e) {
  const m = e.em;
  m.state = 'dead'; m.act = null; m.want = null; m.queue.length = 0; m.chain = null;
  clearEliteOwned(b, e);
  b.telegraphs.length = 0; b.ebullets.length = 0;
  if (b.gw) { b.gw.floors.length = 0; b.gw.timers.length = 0; }
  for (const s of m.summons) if (!s.dead) { s.dead = true; b.addFx({ type: 'puff', x: s.x, y: s.y, r: s.r * 1.5, life: 0.5, color: m.def.c2 }); }
  m.summons.length = 0;
  for (const s of b.enemies) if (s.summonOf === e.id && !s.dead) s.dead = true;
  if (b.pst) { b.pst.frozenT = 0; b.pst.dotT = 0; b.pst.slowT = 0; }
  b.eliteCorpse = { x: e.x, y: e.y, r: e.r, face: e.face, id: e.bossId, t: 0, start: b.t, hov: (m.hov || 0) + (m.jumpH || 0) };
  m.jumpH = 0; m.leap = null;
  b.emit('eliteDefeat', { boss: e.bossId });
}
