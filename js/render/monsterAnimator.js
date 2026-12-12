// =============================================================
// モンスターの正式アニメーション（スプライトシート）の再生管理（全モンスター共通）
//   動作の選び方と攻撃との同期は js/data/monsterMotions.js の定義に従う。エンジン（js/battle/）の値は読むだけで、
//   敵の行動・攻撃・判定・報酬は一切変えない（見た目を合わせるだけ）。
//
//   ・時間はエンジンの戦闘時間（b.t）で進める：一時停止・レベルアップ選択・スロー演出・時間停止にそのまま従う。
//     30fps 設定でも 60fps と同じ速さで再生される（コマは経過時間から決める）
//   ・待機（止まっている）→ idle、接近（移動）→ move（実際の速さに合わせて再生速度を変える）、
//     突進・逃走・とても速い移動 → run
//   ・弾を撃つ敵：エンジンの射撃までの残り時間（shootT / stateT）を見て予備動作を前もって始め、
//     弾が出た瞬間（shootT・cast が戻った瞬間）に「放つコマ」を出す。遅れたら放つ直前のコマで待つ
//   ・体当たりの敵：プレイヤーに触れる直前に攻撃を始め、接触ダメージが入った瞬間（プレイヤーの hurtT が増えた瞬間）に
//     いちばん近くで触れている敵の「当たるコマ」を出す
//   ・突進（溜め→突進→休み）・自爆（点滅）は敵の state に合わせる
//   ・被弾は短く（1.4 倍速）、続けて当たっても一定の間隔を空ける（ずっと怯みっぱなしにしない）
//   ・凍結・気絶の間はそのコマで止める。画面外の敵は 4 フレームに 1 回だけ進める（まとめて進めるので速さは同じ）
//   ・出現：画面内で生まれた敵（イベント・召喚・分裂）は出現モーションから。瞬間移動は元の位置で逆再生して消え、移った先で出現
//   ・死亡・消滅・逃走は renderer の消滅演出（corpse）が 1 回だけ再生する（敵オブジェクトはエンジンが再利用するため）
//
//   状態は敵オブジェクトの e.ma（描画専用。エンジンは読まない）に置き、敵の再利用（id が変わる）で作り直す。
//   毎フレームの新しいオブジェクト・文字列は作らない（大量出現でもごみを出さない）。
// =============================================================
import { MONSTER_MOTIONS, MONSTER_ACTS } from '../data/monsterMotions.js';

/** 動作の優先度（高いものは低いものに割り込まれない） */
export const MON_PRIO = { loco: 0, extra: 1, hurt: 2, act: 3, taunt: 4, spawn: 5 };
/** 被弾の再生速度と、次の被弾モーションまでの間隔（秒） */
const HURT_RATE = 1.4, HURT_GAP = 0.8;
/** 画面外の敵は何フレームに 1 回進めるか（2 の累乗 - 1 のマスク） */
const OFF_MASK = 3;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class MonsterAnimator {
  /**
   * info(type, act) → { n, ms }（そのシートのコマ数と 1 コマの時間）か null。renderer はマニフェストから引く
   */
  constructor(info) {
    this.info = info;
    this.tab = new Map();
    this.b = null; this.prevT = 0; this.dt = 0; this.n = 0; this.pHurt = 0;
    this.hitBy = null; this.over = false;
    /** 瞬間移動で消えた位置（renderer が消滅演出にして空にする） */
    this.vanish = [];
  }

  /** 敵の種類ごとの動作表（素材が揃っていなければ null。素材の無い種類はこれまでどおりの描画） */
  table(type) {
    const c = this.tab.get(type);
    if (c) return c;
    const spec = MONSTER_MOTIONS[type];
    if (!spec || !this.info(type, 'idle') || !this.info(type, 'move')) return null;
    const T = { type, spec, acts: {} };
    for (const a of MONSTER_ACTS) T.acts[a] = this.info(type, a);
    this.tab.set(type, T);
    return T;
  }

  /** 1 フレームの最初に 1 回 */
  begin(b) {
    const p = b.player;
    if (this.b !== b) { this.b = b; this.prevT = b.t; this.pHurt = p.hurtT || 0; this.vanish.length = 0; }
    let dt = b.t - this.prevT;
    this.prevT = b.t;
    if (!(dt > 0)) dt = 0; else if (dt > 0.25) dt = 0.25;
    if (b.timeStop > 0) dt = 0;
    this.dt = dt; this.n++;
    const h = p.hurtT || 0;
    this.hitBy = h > this.pHurt + 0.01 ? this.findStriker(b) : null;
    this.pHurt = h;
    this.over = b.phase === 'dying' || !!p.dead;
  }
  /** 接触ダメージを与えた敵（プレイヤーに触れている敵のうちいちばん近いもの。弾・範囲攻撃なら null のこともある） */
  findStriker(b) {
    const p = b.player;
    let best = null, bd = 3;
    for (const e of b.enemies) {
      if (e.dead || e.boss || !e.ma || !(e.atk > 0)) continue;
      const g = Math.hypot(e.x - p.x, e.y - p.y) - (e.r + p.r);
      if (g < bd) { bd = g; best = e; }
    }
    return best;
  }

  /** 敵 1 体を進める。素材の無い敵・ボスは null */
  update(e, inView) {
    if (e.boss) return null;
    const T = this.table(e.type);
    if (!T) return null;
    let m = e.ma;
    if (!m || m.id !== e.id) m = this.init(e, T, inView);
    m.acc += this.dt;
    if (!inView && ((this.n + e.id) & OFF_MASK) !== 0) return m;
    const dt = m.acc;
    m.acc = 0;
    this.step(e, m, T, dt, inView);
    return m;
  }

  init(e, T, inView) {
    const m = e.ma || (e.ma = {});
    m.id = e.id; m.T = T; m.spec = T.spec; m.acc = 0;
    m.px = e.x; m.py = e.y; m.spd = e.speed || 0; m.vx = 0;
    // ループの開始位置を敵ごとにずらす（同じ種類が揃って同じコマにならないように）
    m.ph = ((e.phase || 0) * 0.618) % 1 * 2;
    // 突進の状態（sst）は空から始める：出現と同じフレームに溜めへ入っていても、溜めの動作を出せるように
    m.hf = e.hitFlash || 0; m.st = e.shootT || 0; m.cs = e.cast || 0; m.sst = null;
    m.cd = 0; m.hurtCd = 0; m.idleT = 0; m.fidgetAt = 1.6 + ((e.phase || 0) * 1.7) % 1.6; m.fi = 0; m.taunted = false;
    m.next = null; m.f = 0;
    m.sa = null; m.sf = -1; m.sk = 0; m.sp = null; m.so = null; // 描画のメモ（renderer）
    m.act = null; m.prio = 0;
    if (inView && e.t < 0.35 && T.acts.spawn) this.play(m, 'spawn', MON_PRIO.spawn);
    else this.loco(e, m, T, 0);
    this.frame(m);
    return m;
  }

  /**
   * 動作を始める。opt：
   *   at   … 放つ・当たるコマ（0 なら無し）。rel が false の間は 0..at-1 を wu 秒で再生し、at-1 で待つ（hold 秒まで）
   *   rel  … 最初から放ったあと（at のコマから再生）   loop … 繰り返す   rate … 再生速度   rev … 逆再生
   *   total … 全コマの合計時間（秒）。指定するとコマの時間をそれに合わせる   kind … 同期の種類（strike/shot/aim/fuse/dash）
   */
  play(m, act, prio, opt) {
    const I = m.T.acts[act];
    if (!I) return false;
    m.act = act; m.n = I.n; m.ms = I.ms; m.t = 0; m.prio = prio;
    m.loop = !!(opt && opt.loop); m.rate = (opt && opt.rate) || 1; m.rev = !!(opt && opt.rev);
    m.at = (opt && opt.at) || 0; m.rel = !!(opt && opt.rel); m.wu = (opt && opt.wu) || 0.001; m.hold = (opt && opt.hold) || 0;
    m.kind = (opt && opt.kind) || null; m.next = null;
    if (opt && opt.total) m.ms = Math.max(30, opt.total * 1000 / I.n);
    if (m.at >= I.n && m.rel) m.at = I.n - 1;
    return true;
  }
  /** 放つ・当たるコマを今出す（予備動作中ならそこから続ける。そうでなければ放つコマから始める） */
  release(m, sp, kind) {
    if (m.act === sp.act && m.kind === kind && m.at > 0 && !m.rel) { m.rel = true; m.t = 0; return; }
    this.play(m, sp.act, MON_PRIO.act, { at: sp.at, rel: true, kind });
  }
  /** 予備動作（0..at-1 を remain 秒で）を始める */
  windup(m, sp, remain, kind, hold) {
    this.play(m, sp.act, MON_PRIO.act, { at: sp.at, wu: Math.max(0.12, remain), kind, hold });
  }
  /** 予備動作の自然な長さ（素材のコマ時間 × 放つコマまでの数。0.2〜0.75 秒） */
  lead(T, sp) { return clamp(sp.at * T.acts[sp.act].ms / 1000, 0.2, 0.75); }

  step(e, m, T, dt, inView) {
    const b = this.b, p = b.player, S = T.spec;
    // ---- 移動の速さ（実際に動いた距離から。瞬間移動・再配置は除く） ----
    const mx = e.x - m.px, my = e.y - m.py;
    m.px = e.x; m.py = e.y;
    const md2 = mx * mx + my * my;
    if (md2 > 60 * 60) {
      if (S.teleport && inView && dt > 0 && b.phase === 'play') this.teleported(e, m, e.x - mx, e.y - my);
    } else if (dt > 0) {
      m.spd += (Math.sqrt(md2) / dt - m.spd) * Math.min(1, dt * 8);
      m.vx = m.vx * 0.8 + mx / dt * 0.2;
    }
    // ---- 被弾 ----
    if (e.hitFlash > m.hf + 0.001) this.onHit(m);
    m.hf = e.hitFlash;
    if (m.cd > 0) m.cd -= dt;
    if (m.hurtCd > 0) m.hurtCd -= dt;
    // 凍結・気絶：そのコマで止める
    if (e.frozenT > 0 || e.stunT > 0) { m.idleT = 0; return; }
    // ---- エンジンの状態に合わせる ----
    const dist = Math.hypot(p.x - e.x, p.y - e.y);
    if (this.over) {
      if (!m.taunted && m.prio < MON_PRIO.taunt) {
        m.taunted = true;
        if (S.taunt) this.play(m, S.taunt, MON_PRIO.taunt);
      }
    } else {
      const ai = e.def.ai;
      if (ai === 'spore' || ai === 'ranged' || ai === 'orbiter') this.shooter(e, m, T, dist, ai);
      else if (ai === 'caster') this.caster(e, m, T);
      else if (ai === 'bomber') this.bomber(e, m, T);
    }
    // ---- 進める ----
    m.t += dt * m.rate;
    if (!m.loop && this.done(m)) this.finish(e, m, T);
    // 突進・体当たりは進めたあとに決める（出現・被弾が終わった同じフレームに溜め・当たるコマを出せるように）
    if (!this.over) {
      if (e.def.ai === 'charger') this.charger(e, m, T);
      this.striker(e, m, T, dist);
    }
    if (m.prio === MON_PRIO.loco) this.loco(e, m, T, dt);
    this.frame(m);
  }

  // ---------------- エンジンの状態ごとの同期 ----------------
  /** 弾を撃つ敵（胞子・弓・鬼火）：shootT が戻った瞬間が発射 */
  shooter(e, m, T, dist, ai) {
    const S = T.spec, d = e.def;
    const sp = e.elite && S.eliteShot && T.acts[S.eliteShot.act] ? S.eliteShot : S.shot;
    const fired = e.shootT > m.st + 0.2;
    m.st = e.shootT;
    if (!sp || !T.acts[sp.act]) return;
    if (fired) {
      if (m.prio <= MON_PRIO.act) { this.release(m, sp, 'shot'); if (S.afterShot) m.next = S.afterShot; }
      return;
    }
    if (m.prio >= MON_PRIO.act) return;
    const range = ai === 'spore' ? d.shoot.range : ai === 'ranged' ? d.keep + 160 : 380;
    const lead = this.lead(T, sp);
    if (e.shootT > 0 && e.shootT <= lead && dist < range + 10) this.windup(m, sp, e.shootT, 'shot', 0.9);
  }
  /** 呪術師：cast が立った瞬間に魔法陣が出る（瞬間移動になったときは teleported が出現モーションに替える） */
  caster(e, m, T) {
    const S = T.spec;
    const sp = e.elite && S.eliteShot && T.acts[S.eliteShot.act] ? S.eliteShot : S.shot;
    const casted = (e.cast || 0) > m.cs + 0.2;
    m.cs = e.cast || 0;
    if (!sp || !T.acts[sp.act]) return;
    if (casted) { if (m.prio <= MON_PRIO.act) this.release(m, sp, 'shot'); return; }
    if (m.prio >= MON_PRIO.act) return;
    if (e.stateT > 0 && e.stateT <= this.lead(T, sp)) this.windup(m, sp, e.stateT, 'shot', 0.4);
  }
  /** 突進する敵：溜め（予兆の線）→ 突進 → 休み */
  charger(e, m, T) {
    const S = T.spec, st = e.state;
    // 出現の途中に変わった状態は、出現が終わってから（残り時間に合わせて）出す
    if (st === m.sst || m.prio >= MON_PRIO.spawn) return;
    m.sst = st;
    if (st === 'aim' && S.aim && T.acts[S.aim]) this.play(m, S.aim, MON_PRIO.act, { at: T.acts[S.aim].n, wu: Math.max(0.2, e.stateT), kind: 'aim', hold: 99 });
    else if (st === 'dash' && T.acts.run) this.play(m, 'run', MON_PRIO.act, { loop: true, rate: 1.7, kind: 'dash' });
    else if (st === 'rest' && S.rest && T.acts[S.rest]) this.play(m, S.rest, MON_PRIO.extra, { total: Math.max(0.3, e.stateT) });
    else if (m.kind === 'aim' || m.kind === 'dash') { m.prio = MON_PRIO.loco; m.kind = null; }
  }
  /** 自爆する敵：点滅（fuse）の間に at のコマまで進め、そのコマで自爆を待つ */
  bomber(e, m, T) {
    if (e.state !== 'fuse' || m.kind === 'fuse') return;
    const S = T.spec;
    const sp = e.elite && S.eliteFuse && T.acts[S.eliteFuse.act] ? S.eliteFuse : S.fuse;
    if (sp && T.acts[sp.act]) this.play(m, sp.act, MON_PRIO.act, { at: Math.min(T.acts[sp.act].n, sp.at + 1), wu: Math.max(0.2, e.stateT), kind: 'fuse', hold: 99 });
  }
  /** 体当たり：触れる直前に始め、接触ダメージが入った瞬間に当たるコマ */
  striker(e, m, T, dist) {
    const S = T.spec;
    const sk = e.elite && S.eliteStrike && T.acts[S.eliteStrike.act] ? S.eliteStrike : S.strike;
    if (!sk || !T.acts[sk.act] || !(e.atk > 0)) return;
    if (this.hitBy === e) {
      if (m.kind === 'strike' && m.at > 0 && !m.rel) { m.rel = true; m.t = 0; }
      // 振り抜いたあと（空振りのあと）に当たった：当たるコマからもう一度
      // 出現の途中に体が触れて当たったときも、当たったコマを出す（当たり判定と見た目を食い違わせない）
      else if (m.prio < MON_PRIO.act || m.act === 'spawn' || (m.kind === 'strike' && m.t * 1000 > m.ms * 0.5)) this.play(m, sk.act, MON_PRIO.act, { at: sk.at, rel: true, kind: 'strike' });
      return;
    }
    if (m.prio >= MON_PRIO.act || m.cd > 0 || e.jump) return;
    const wu = this.lead(T, sk);
    const gap = dist - (e.r + this.b.player.r);
    if (gap < 4 + Math.min(36, m.spd * wu)) this.windup(m, sk, wu, 'strike', 0.12);
  }
  onHit(m) {
    if (m.prio >= MON_PRIO.hurt || m.hurtCd > 0 || !m.T.acts.hurt) return;
    this.play(m, 'hurt', MON_PRIO.hurt, { rate: HURT_RATE });
    m.hurtCd = HURT_GAP;
  }
  /** 瞬間移動：元の位置は逆再生の出現で消え（renderer が描く）、移った先で出現 */
  teleported(e, m, ox, oy) {
    if (this.vanish.length < 16) this.vanish.push({ e, x: ox, y: oy, flip: this.flipOf(e, m) });
    this.play(m, 'spawn', MON_PRIO.spawn);
  }

  // ---------------- 移動・待機 ----------------
  loco(e, m, T, dt) {
    const d = e.def, S = T.spec;
    let act, rate = 1;
    // 走る（run）のは逃げる敵だけ（突進は charger が出す）。ノックバックで押されて速いときは move のまま
    if (d.ai === 'flee' && T.acts.run) { act = 'run'; rate = clamp(m.spd / Math.max(90, d.speed), 0.7, 1.8); }
    else if (m.spd > (m.act === 'idle' ? 9 : 5)) { act = 'move'; rate = clamp(m.spd / Math.max(20, d.speed), 0.55, 1.5); }
    else act = 'idle';
    if (act === 'idle') {
      m.idleT += dt;
      const F = S.fidget;
      if (F && F.length && m.idleT >= m.fidgetAt && !this.over) {
        const a = F[m.fi++ % F.length];
        m.idleT = 0;
        if (this.play(m, a, MON_PRIO.extra)) return;
      }
    } else m.idleT = 0;
    if (m.act !== act || !m.loop) { this.play(m, act, MON_PRIO.loco, { loop: true, rate }); }
    else m.rate = rate;
  }

  // ---------------- コマ ----------------
  done(m) {
    if (m.at > 0 && !m.rel) {
      if (m.t <= m.wu + m.hold) return false;
      if (m.kind === 'strike') { m.rel = true; m.t = 0; return false; } // 空振り：そのまま振り抜く
      return true; // 弾が出なかった（射程外になった）：取りやめる
    }
    return m.t * 1000 >= (m.n - (m.at > 0 ? m.at : 0)) * m.ms;
  }
  finish(e, m, T) {
    const S = T.spec;
    if (m.kind === 'strike') m.cd = 0.25 + ((e.id * 0.37) % 0.4);
    const nx = m.next;
    m.next = null;
    // 撃ったあとの動作（弓兵が次の矢をつがえる）は、ほとんど動いていないときだけ（滑って見えないように）
    if (nx && T.acts[nx] && !(nx === S.afterShot && m.spd > 30) && this.play(m, nx, MON_PRIO.extra)) return;
    m.prio = MON_PRIO.loco; m.kind = null; m.loop = false;
    this.loco(e, m, T, 0);
  }
  frame(m) {
    let f;
    if (m.loop) f = Math.floor((m.t + m.ph) * 1000 / m.ms) % m.n;
    else if (m.at > 0 && !m.rel) f = Math.min(m.at - 1, Math.floor(m.t / m.wu * m.at));
    else {
      f = (m.at > 0 ? m.at : 0) + Math.floor(m.t * 1000 / m.ms);
      if (f > m.n - 1) f = m.n - 1;
      if (m.rev) f = m.n - 1 - f;
    }
    m.f = f < 0 ? 0 : f;
  }
  /** 左右反転するか（素材の向き × 進む・狙う向き。逃げる敵は走っていく向き） */
  flipOf(e, m) {
    let face = e.face || 1;
    if (e.def.ai === 'flee' && Math.abs(m.vx) > 8) face = m.vx > 0 ? 1 : -1;
    return face * (m.spec.facing === 'left' ? -1 : 1) < 0;
  }
}

/**
 * 死亡・消滅・逃走・瞬間移動の消える演出の進み具合（renderer の corpse が使う）。
 *   acts … MonsterAnimator.table(type).acts。kind 'death' … 死亡 → 消滅、'vanish' … 出現の逆再生（だんだん透明に）
 *   t … 経過時間（秒）。戻り値 out（{ act, f, k＝死亡の進み 0..1, alpha }）か null（終わった）
 */
export function corpseFrame(acts, kind, t, out) {
  if (kind === 'vanish') {
    const S = acts.spawn;
    if (!S) return null;
    const tot = S.n * S.ms / 1000;
    if (t >= tot) return null;
    out.act = 'spawn'; out.f = S.n - 1 - Math.min(S.n - 1, Math.floor(t * 1000 / S.ms)); out.k = t / tot;
    out.alpha = 1 - Math.max(0, (out.k - 0.3) / 0.7);
    return out;
  }
  const D = acts.death, V = acts.despawn;
  if (!D) return null;
  const td = D.n * D.ms / 1000, tv = V ? V.n * V.ms / 1000 : 0;
  if (t < td) { out.act = 'death'; out.f = Math.min(D.n - 1, Math.floor(t * 1000 / D.ms)); out.k = t / td; out.alpha = 1; return out; }
  if (t < td + tv) { out.act = 'despawn'; out.f = Math.min(V.n - 1, Math.floor((t - td) * 1000 / V.ms)); out.k = 1; out.alpha = 1; return out; }
  return null;
}
/** 消える演出の長さ（秒） */
export function corpseLength(acts, kind) {
  if (kind === 'vanish') return acts.spawn ? acts.spawn.n * acts.spawn.ms / 1000 : 0;
  return ((acts.death ? acts.death.n * acts.death.ms : 0) + (acts.despawn ? acts.despawn.n * acts.despawn.ms : 0)) / 1000;
}
