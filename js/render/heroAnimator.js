// =============================================================
// 正式アニメーション（スプライトシート）の再生管理
//   assets/battle/animations/{キャラID}_{動作}.webp があるキャラ（現在はリオ）の戦闘中の動作とコマを決める。
//   見た目だけを扱い、判定・攻撃速度・クールダウン・ダメージには一切触れない（エンジンの状態を読むだけ）。
//
//   ・単発の動作（攻撃・連続攻撃・詠唱・回避・ダッシュ・必殺技・被弾・死亡・勝利）は
//     経過時間からコマを決めるので、シートの全コマが順番に再生される（30fps でも 1 コマ 36ms 以上）。
//   ・歩行・走行は「進んだ距離」でコマを進める（移動速度とコマ送りが一致し、足が滑らない）。
//   ・通常攻撃は武器の残りクールダウンを見て予備動作を先に始め、振り抜きのコマが実際の斬撃と同時に出る。
//   ・別のキャラにシートを追加したときも、このモジュールはそのまま使える（コマ数が違えば時間を等分）。
// =============================================================

/**
 * 動作ごとの再生設定（ms はリオの提供コマ数に合わせた 1 コマの時間。コマ数が違うシートでは合計時間を等分）
 *   hit / hit2 … 斬撃が出るコマ（予備動作をここに合わせる）
 *   moveFrom / moveTo … 移動しながら攻撃するときに使う範囲（足を止める時間を短くする）
 *   cancel … このコマ以降は移動入力で走りに戻れる
 *   hold … 最後のコマで止める（死亡・勝利）
 */
export const MOTION_SPEC = {
  idle: { loop: 'time', ms: 170 },
  walk: { loop: 'dist', stride: 46 }, // 全コマで進む距離（ワールド単位）
  run: { loop: 'dist', stride: 72 }, //  基本の移動速度 150 で 1 コマ 80ms
  attack: { ms: [60, 60, 55, 85, 75, 85], hit: 3, moveFrom: 2, moveTo: 4, prio: 2 },
  combo: { ms: [50, 50, 36, 36, 36, 75, 70, 80], hit: 2, hit2: 5, moveFrom: 1, moveTo: 5, prio: 2 },
  cast: { ms: [80, 80, 90, 100, 90, 80], prio: 1, cancel: 4 },
  dodge: { ms: [40, 45, 55, 85, 90, 90], prio: 3, cancel: 4 },
  dash: { ms: [36, 40, 45, 55, 70, 70], prio: 3, cancel: 4 },
  ult: { prio: 5 },
  hurt: { ms: [60, 60, 65, 65], prio: 4 },
  death: { ms: [110, 110, 120, 130, 140, 200], hold: true },
  victory: { ms: [150, 170, 420, 170, 170, 200], hold: true },
};
/** 移動中とみなす速度（ワールド単位/秒） */
const MOVE_EPS = 18;
/** 近接武器（体で振る）と、詠唱で放つ武器（サブ武器が撃ったときに詠唱の動作を出す） */
const MELEE = new Set(['slash', 'axe', 'spear', 'demonblade']);
const CASTED = new Set(['bolt', 'lightning', 'meteor', 'frost', 'gravity', 'starfall', 'familiar', 'skull', 'orbit', 'quake']);

/** 合計時間 total（秒）を n コマへ。spec の ms がコマ数と同じならその比率で配分 */
function frameTimes(spec, n, total) {
  const ms = spec && spec.ms && spec.ms.length === n ? spec.ms : null;
  const base = ms ? ms.reduce((a, v) => a + v, 0) / 1000 : 1;
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = ms ? (ms[i] / 1000) * (total === undefined ? 1 : total / base) : (total === undefined ? 0.1 : total / n);
  return out;
}
function sum(a, from = 0, to = a.length) { let s = 0; for (let i = from; i < to; i++) s += a[i]; return s; }

/** 斬撃の本数（星刃斬は Lv4 で背後にも斬撃＝2 本、進化で 2 連の全周斬り）。見た目の選択だけに使う */
function slashCount(b, w) {
  if (w.evolved) return 2;
  return Math.max(1, (w.p && w.p.amount ? w.p.amount : 1) + ((b.st && b.st.amount) || 0));
}
/** エンジンの aimAngle と同じ向き（最も近い敵、いなければ移動方向） */
function aimFace(b, cur) {
  const p = b.player;
  let ang;
  const e = typeof b.nearestEnemy === 'function' ? b.nearestEnemy(p.x, p.y, 260) : null;
  if (e) ang = Math.atan2(e.y - p.y, e.x - p.x); else ang = Math.atan2(p.dirY || 0, p.dirX || 1);
  const c = Math.cos(ang);
  return Math.abs(c) < 0.17 ? cur : c > 0 ? 1 : -1;
}

export class HeroAnimator {
  constructor() { this.reset(); }
  reset() {
    this.act = null; // 再生中の単発動作 { name, sheet, n, t, times, seq, total, face, prio, hit, end, cancel }
    this.phase = 0; this.gait = 'run'; this.spd = 0;
    this.px = null; this.py = 0; this.bt = null;
    this.hurtT = 0; this.dashT = 0; this.castWait = 0; this.idleT = 0;
    this.cd = new Map(); // 武器ごとの前回の残りクールダウン（撃った瞬間＝増えたとき）
    this.face = 1;
    this.stats = { frames: {} }; // 実際に表示したコマ（テスト・プレイテスト用）
    this.out = { anim: 'idle', sheet: 'idle', frame: 0, k: 0, face: 1 };
  }

  /** 動作を開始する。resolve(name) → { name, n } | null（そのキャラにシートが無ければ開始しない） */
  start(name, resolve, opt = {}) {
    const r = resolve(name);
    if (!r) return null;
    const spec = MOTION_SPEC[r.name] || {};
    let times, seq = null;
    if (opt.seq) { seq = opt.seq; times = opt.times; }
    else times = frameTimes(spec, r.n, opt.total);
    if (opt.scale && opt.scale !== 1) times = times.map((v) => v * opt.scale);
    const order = seq || times.map((_, i) => i);
    const total = sum(times);
    const a = {
      name, sheet: r.name, n: r.n, t: opt.t || 0, times, seq: order, total, face: opt.face || this.face,
      prio: opt.prio !== undefined ? opt.prio : spec.prio || 0, hold: !!spec.hold,
      hit: opt.hit, end: opt.end !== undefined ? opt.end : total, cancel: opt.cancel,
    };
    this.act = a;
    return a;
  }
  /** 必殺技（エンジンの必殺技の継続時間 dur に合わせる。リオの 12 コマは溜め→連続斬り（2 回）→構え直し） */
  startUlt(dur, resolve) {
    const r = resolve('ult');
    if (!r) return;
    const D = Math.max(0.8, Math.min(2.2, dur || 1.2));
    if (r.n === 12) {
      const wind = Math.min(0.32, D * 0.19), rec = 0.2;
      const seq = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 4, 5, 6, 7, 8, 9, 10, 11];
      const mid = (D - wind - rec) / 12;
      const times = seq.map((f, i) => (i < 4 ? wind / 4 : i < 16 ? mid : rec / 2));
      this.start('ult', resolve, { seq, times, prio: 5, cancel: 16 });
    } else this.start('ult', resolve, { total: D, prio: 5 });
  }

  /** 毎フレーム呼ぶ。b … エンジン、rdt … 実時間の経過（待機の呼吸だけに使う） */
  update(b, rdt, resolve) {
    const p = b.player, O = this.out;
    let gdt = this.bt === null ? 0 : b.t - this.bt;
    if (!(gdt > 0) || gdt > 0.5) gdt = 0;
    this.bt = b.t;
    if (this.px === null) { this.px = p.x; this.py = p.y; }
    const dist = Math.hypot(p.x - this.px, p.y - this.py);
    this.px = p.x; this.py = p.y;
    const inDash = p.dashT > 0;
    if (gdt > 0) {
      const v = p.moving && !inDash ? Math.min(dist / gdt, 1500) : 0;
      this.spd += (v - this.spd) * Math.min(1, gdt * 14);
    }
    const moving = p.moving && this.spd > MOVE_EPS;
    this.face = p.face || 1;

    // 1) 死亡：エンジンの死亡時間でコマを進め、倒れた最後のコマで止める
    if (p.dead) return this.oneShot(O, 'death', p.deadT || 0, resolve);
    // 2) 勝利：クリア演出の時間で 1 回再生し、最後のポーズで止める
    if (b.phase === 'clearing' || (b.over && b.result && b.result.cleared)) return this.oneShot(O, 'victory', b.phase === 'clearing' ? b.clearT || 0 : 99, resolve);

    let a = this.act;
    if (a) { a.t += gdt; if (a.t >= a.end && !a.hold) a = this.act = null; }
    const prio = a ? a.prio : -1;
    // 3) 被弾（必殺技中は除く）
    if (p.hurtT > this.hurtT + 0.01 && prio < 5) a = this.start('hurt', resolve, { total: Math.max(0.15, p.hurtT), prio: 4 });
    this.hurtT = p.hurtT;
    // 4) 回避：移動しながらならダッシュ（踏み込み）、立ち止まっていればその場からの回避（転がり）
    if (p.dashT > this.dashT + 0.01 && (!a || a.prio < 5)) {
      const ix = b.input ? b.input.x : 0, iy = b.input ? b.input.y : 0;
      const dir = Math.abs(p.dashDirX) > 0.15 ? (p.dashDirX > 0 ? 1 : -1) : this.face;
      a = this.start(Math.hypot(ix, iy) > 0.1 ? 'dash' : 'dodge', resolve, { face: dir, prio: 3, cancel: 4 }) || a;
    }
    this.dashT = p.dashT;
    // 5) 攻撃：主武器（キャラ固有の武器）の残りクールダウンから、振り抜きのコマを斬撃の瞬間に合わせる
    const ws = b.weapons || [];
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i];
      const prev = this.cd.has(w) ? this.cd.get(w) : w.cdT;
      const fired = w.cdT > prev + 0.02; // 撃つとクールダウンが戻る
      this.cd.set(w, w.cdT);
      if (i === 0 && MELEE.has(w.beh)) a = this.melee(b, w, fired, a, moving, resolve);
      else if (fired && CASTED.has(w.beh)) a = this.cast(a, moving, resolve, ws[0] && MELEE.has(ws[0].beh) ? ws[0].cdT : 99);
    }
    this.castWait = Math.max(0, this.castWait - gdt);
    // 動作の途中でも、移動入力があれば走りに戻れる（足を止めたまま滑らない）
    if (a && a.cancel !== undefined && moving && !inDash) {
      const idx = this.seqIndex(a);
      if (idx >= a.cancel) a = this.act = null;
    }
    if (a) return this.emitAct(O, a);
    // 6) 歩行・走行：進んだ距離でコマを進める
    if (moving) {
      const ratio = this.spd / ((b.st && b.st.move) || 150);
      if (this.gait === 'run' && ratio < 0.5) this.gait = 'walk';
      else if (this.gait === 'walk' && ratio > 0.62) this.gait = 'run';
      const r = resolve(this.gait);
      if (r) {
        const spec = MOTION_SPEC[r.name] || MOTION_SPEC.run;
        // ゆっくり進むときは歩幅も狭くする（足の運びが極端に遅くならないように）。コマは常に進んだ距離に比例
        const k = r.name === 'walk' ? Math.max(0.45, Math.min(1, ratio / 0.45)) : Math.max(0.75, Math.min(1, ratio));
        this.phase = (this.phase + dist / ((spec.stride || 72) * k)) % 1;
        return this.emit(O, this.gait, r.name, Math.floor(this.phase * r.n) % r.n, this.phase, this.face);
      }
    }
    // 7) 待機（呼吸）。止まったら次に走り出すときは 1 コマ目から
    if (!p.moving) this.phase = 0;
    this.idleT += rdt;
    const r = resolve('idle');
    const n = r ? r.n : 1;
    const ms = (MOTION_SPEC.idle.ms || 170) / 1000;
    return this.emit(O, 'idle', r ? r.name : 'idle', Math.floor(this.idleT / ms) % n, 0, this.face);
  }

  /** 主武器（近接）の予備動作・振り抜き・構え直し */
  melee(b, w, fired, a, moving, resolve) {
    const p = b.player;
    if (b.phase !== 'play' || p.dead) return a;
    const name = slashCount(b, w) >= 2 ? 'combo' : 'attack';
    const r = resolve(name);
    if (!r) return a;
    const spec = MOTION_SPEC[r.name] || {};
    const hit = spec.hit !== undefined && spec.ms && spec.ms.length === r.n ? spec.hit : Math.floor(r.n / 2);
    // 攻撃が速いとき（狂戦士化など）は全体を縮める（コマは飛ばさない）
    const cd = Math.max(0.05, (w.p ? w.p.cd : 1) * ((b.st && b.st.cdMul) || 1) * (p.buffs && p.buffs.berserk ? 0.5 : 1));
    let times = frameTimes(spec, r.n);
    const total = sum(times);
    const scale = Math.max(0.5, Math.min(1, (cd * 0.9) / total));
    times = times.map((v) => v * scale);
    // 連続攻撃：2 本目の斬撃（背後）がエンジンの間隔（通常 0.08 秒・進化 0.14 秒）に近いコマで出るように
    if (r.name === 'combo' && spec.hit2 !== undefined && r.n === spec.ms.length) {
      const gap = w.evolved ? 0.14 : 0.08;
      const per = Math.max(0.036, gap / (spec.hit2 - hit));
      for (let i = hit; i < spec.hit2; i++) times[i] = per;
    }
    const from = moving && spec.moveFrom !== undefined ? spec.moveFrom : 0;
    const to = moving && spec.moveTo !== undefined ? spec.moveTo + 1 : r.n;
    const hitAt = sum(times, from, hit); // 動作開始から斬撃のコマまで
    const startT = sum(times, 0, from);
    const end = sum(times, 0, to);
    // 何も再生していない（前の攻撃が終わった）とき
    const free = !a || ((a.name === 'attack' || a.name === 'combo') && a.t >= a.end - 0.001);
    const mk = (t, didFire) => {
      const na = this.start(name, resolve, { prio: 2, hit: sum(times, 0, hit), end, t: startT + t, face: aimFace(b, this.face) });
      if (!na) return a;
      na.times = times; na.seq = times.map((_, i) => i); na.total = sum(times); na.end = end; na.cycle = w; na.fired = !!didFire;
      // 振り抜いた後（追従のコマ以降）は、移動入力があれば走りに戻る
      na.cancel = spec.moveTo !== undefined ? Math.min(r.n - 1, spec.moveTo + 1) : r.n;
      return na;
    };
    if (fired) {
      // 斬撃が出た：予備動作中ならぴったり合わせ、予備動作が無ければ振り抜きのコマから始める
      if (a && a.cycle === w && (a.name === 'attack' || a.name === 'combo') && Math.abs(a.t - a.hit) < 0.09) { a.t = a.hit; a.face = aimFace(b, a.face); a.fired = true; return a; }
      if (free || (a && a.prio <= 2)) return mk(hitAt, true);
      return a;
    }
    // 予備動作：次の斬撃までの残り時間が予備動作の長さを切ったら始める
    const remain = w.cdT;
    // 詠唱中は予備動作を待つ（詠唱を途中で切らない）。斬撃が出た瞬間は上の処理で振り抜きを優先する
    if (remain > 0 && remain <= hitAt && (free || (a && a.prio < 1))) {
      if (a && a.cycle === w && !a.fired && (a.name === 'attack' || a.name === 'combo')) return a; // すでに予備動作中
      return mk(hitAt - remain, false);
    }
    return a;
  }
  /** サブ武器（魔法）を撃ったとき：立ち止まっていて他の動作が無ければ詠唱（連発はしない） */
  cast(a, moving, resolve, nextAttack) {
    if (a || moving || this.castWait > 0) return a;
    // 次の通常攻撃（予備動作を含む）までに詠唱が終わるときだけ（途中で切れないように）
    const r = resolve('cast');
    if (!r || nextAttack < sum(frameTimes(MOTION_SPEC[r.name] || {}, r.n)) + 0.03) return a;
    const na = this.start('cast', resolve, { prio: 1, cancel: 4 });
    if (na) this.castWait = 1.4;
    return na || a;
  }

  seqIndex(a) {
    let t = a.t;
    // 境目ちょうど（斬撃の瞬間に合わせた時刻）は次のコマとして扱う（小数の誤差で 1 コマ遅れないように）
    for (let i = 0; i < a.seq.length; i++) { t -= a.times[i]; if (t < -1e-7) return i; }
    return a.seq.length - 1;
  }
  emitAct(O, a) {
    const i = this.seqIndex(a);
    return this.emit(O, a.name, a.sheet, a.seq[i], Math.min(1, a.t / (a.total || 1)), a.face);
  }
  /** 時間 t で決まる 1 回再生の動作（死亡・勝利）。最後のコマで止める */
  oneShot(O, name, t, resolve) {
    const r = resolve(name);
    if (!r) return this.emit(O, name, name, 0, 0, this.face);
    const times = frameTimes(MOTION_SPEC[r.name] || {}, r.n);
    let f = 0, s = t;
    while (f < r.n - 1 && s >= times[f]) { s -= times[f]; f++; }
    this.act = null;
    return this.emit(O, name, r.name, f, Math.min(1, t / sum(times)), this.face);
  }
  emit(O, anim, sheet, frame, k, face) {
    O.anim = anim; O.sheet = sheet; O.frame = frame; O.k = k; O.face = face || 1;
    const S = this.stats.frames;
    (S[sheet] || (S[sheet] = new Set())).add(frame);
    return O;
  }
}
