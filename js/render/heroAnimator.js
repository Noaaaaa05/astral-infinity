// =============================================================
// 正式アニメーション（スプライトシート）の再生管理
//   assets/battle/animations/{キャラID}_{動作}.webp があるキャラの戦闘中の動作とコマを決める。
//   キャラごとの定義（使う／修正版待ち・向き・身長）は js/data/charMotions.js。
//   見た目だけを扱い、判定・攻撃速度・クールダウン・ダメージには一切触れない（エンジンの状態を読むだけ）。
//
//   ・単発の動作（攻撃・連続攻撃・詠唱・回避・ダッシュ・必殺技・被弾・死亡・勝利）は
//     経過時間からコマを決めるので、シートの全コマが順番に再生される（30fps でも 1 コマ 36ms 以上）。
//   ・歩行・走行は「進んだ距離」でコマを進める（移動速度とコマ送りが一致し、足が滑らない）。
//   ・通常攻撃は武器の残りクールダウンを見て予備動作を先に始め、振り抜きのコマが実際の斬撃と同時に出る。
//   ・別のキャラにシートを追加したときも、このモジュールはそのまま使える（コマ数が違えば時間を等分）。
//   ・再生設定（profile）：剣士（リオ）= MOTION_SPEC、魔術師（ミナ）= MAGE_SPEC。
//     ほかのキャラは初期武器の種類で melee（近接）/ ranged（射撃・魔法）/ support（常駐型）の汎用設定。
//     魔術師は主武器（魔弾）の発射に杖を振り上げるコマを合わせ、移動中は走りのまま杖先から撃つ（足を止めて滑らない）。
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
/**
 * 魔術師（杖から魔法を放つ）の再生設定。ミナの提供コマに合わせた値。ここに無い動作は MOTION_SPEC と同じ。
 *   attack … 構え → 杖を引く → 溜め → 杖を振り上げて発射（hit）→ 残心 → 構え直し
 *   combo  … 杖を引く → 突き出して 1 発目 → 戻す → 2 発目 → 3 発目 → 構え直し（hits の各コマで 1 発ずつ）
 *   cast   … 杖を掲げる（peak のコマでサブ武器の魔法が出るように前から始める）
 *   ult    … 溜め（0〜3）→ 杖を振り上げる（4・5）→ 掲げたまま流星を降らせる（6〜9 を繰り返す）→ 構え直し（10・11）
 */
export const MAGE_SPEC = Object.assign({}, MOTION_SPEC, {
  attack: { ms: [70, 70, 60, 90, 90, 100], hit: 3, prio: 2 },
  combo: { ms: [60, 55, 50, 45, 50, 60, 80, 90], hit: 2, hits: [2, 4, 5], prio: 2 },
  cast: { ms: [80, 80, 90, 120, 90, 80], peak: 3, prio: 1, cancel: 4 },
  ult: { prio: 5, peak: 6 },
});
/**
 * 汎用の再生設定（リオ・ミナ以外のキャラ）。提供素材は同じ型（構え→予備動作→攻撃→残心→構え直し）で
 * 描かれているので、コマ数が同じならリオ・ミナのコマ配分と攻撃のコマを使う。コマ数が違うシートは
 * 素材管理 JSON の 1 コマの時間（preview_frame_ms）で等分し、攻撃のコマは中央。
 *   melee   … 近接武器（振る・突く・叩きつける）：リオと同じ合わせ方（予備動作 → 攻撃の瞬間に振り抜き）
 *   ranged  … 撃ち出す武器・魔法：ミナと同じ合わせ方（放つコマを発射の瞬間に。移動中は走りのまま撃つ）
 *   support … 常駐型（聖域・炎の轍・小精霊・守護星環）：撃つ瞬間が無いので、聖域・炎の轍は発動の瞬間に合わせて
 *             間隔をあけて攻撃の動作を出す。小精霊は呼び出したときに詠唱。守護星環は星環が現れる瞬間に詠唱の
 *             手を掲げるコマを合わせ、星が敵に当たると攻撃の動作。サブ武器を持てばその発射にも合わせる
 *   必殺技は 1 回通して再生する（コマを繰り返さない）。「放つ」コマが決まっているキャラ（charMotions の ultPeak）は
 *             溜めを短く通し、そのコマで必殺技の提供エフェクトを出す
 */
export const MELEE_SPEC = Object.assign({}, MOTION_SPEC, { ult: { prio: 5 } });
export const RANGED_SPEC = Object.assign({}, MOTION_SPEC, { attack: MAGE_SPEC.attack, combo: MAGE_SPEC.combo, cast: MAGE_SPEC.cast, ult: { prio: 5 } });
/** 再生設定の一覧 */
export const MOTION_PROFILES = { sword: MOTION_SPEC, mage: MAGE_SPEC, melee: MELEE_SPEC, ranged: RANGED_SPEC, support: RANGED_SPEC };
/** 専用の再生設定を持つキャラ */
const PROFILE_BY_CHAR = { n_lio: 'sword', n_mina: 'mage' };
const PROFILE_BY_CLASS = { mage: 'mage' };
/** 汎用の再生設定での、初期武器の種類（武器 ID ＝挙動の名前） */
const SWING = new Set(['slash', 'axe', 'spear', 'demonblade', 'quake']);
const SHOTS = new Set(['bolt', 'arrow', 'dagger', 'frost', 'skull', 'lightning', 'meteor', 'starfall', 'gravity']);
const PULSE = new Set(['aura', 'firetrail']);
/** 常駐型の武器で攻撃の動作を出す最短の間隔（秒）。発動のたびに出すと動きっぱなしになるため */
const PULSE_GAP = 1.6;
/** 撃ち出す武器が何発も出すときの間隔（秒。js/battle/weapons.js の schedule と同じ値）。連続攻撃の突き出しのコマを 1 発ずつに合わせる */
const SHOT_GAP = { bolt: 0.07, arrow: 0.06, dagger: 0.035, frost: 0.05, skull: 0.1, lightning: 0.05 };
/**
 * 汎用の再生設定で、通常攻撃と連続攻撃を選ぶための「武器そのものの攻撃数」（武器のレベルで増えた分。進化は連続攻撃）。
 * パッシブ・装備で増えた弾数は数えない（シルフィは最初から 3 本射るが、武器が育つまでは通常攻撃の動作）
 */
function ownCount(w) { return w.evolved ? 99 : Math.max(1, (w.p && w.p.amount) || 1); }
/**
 * キャラ → 再生設定の名前。リオ＝sword、ミナ＝mage。ほかのキャラは初期武器の種類から melee / ranged / support。
 * どれにも当てはまらないときは従来どおり（魔術師＝mage、それ以外＝sword）。
 */
export function motionProfileFor(charDef) {
  if (!charDef) return 'sword';
  if (PROFILE_BY_CHAR[charDef.id]) return PROFILE_BY_CHAR[charDef.id];
  const wpn = charDef.weapon;
  if (charDef.id && wpn) {
    if (SWING.has(wpn)) return 'melee';
    if (SHOTS.has(wpn)) return 'ranged';
    if (PULSE.has(wpn) || wpn === 'familiar' || wpn === 'orbit') return 'support';
  }
  return PROFILE_BY_CLASS[charDef.cls] || 'sword';
}
/**
 * 汎用の再生設定で、攻撃の動作を合わせる武器。ふつうは初期武器。
 * 初期武器が小精霊（本人は撃たない）なら、最初に取ったサブ武器のうち体で振る・投げる・射るもの（魔法のサブ武器は詠唱で出す）
 */
function driverIndex(ws) {
  const w0 = ws[0];
  if (w0 && (SWING.has(w0.beh) || SHOTS.has(w0.beh) || PULSE.has(w0.beh))) return 0;
  for (let i = 1; i < ws.length; i++) if (SWING.has(ws[i].beh) || (SHOTS.has(ws[i].beh) && !CASTED.has(ws[i].beh))) return i;
  return -1;
}
/**
 * 必殺技の「放つ」コマが決まっているキャラ（js/data/charMotions.js の ultPeak）：溜めの 1 コマの時間と、放った後の 1 コマの最短（秒）。
 *   どちらも 30fps の 1 フレーム（0.033 秒）より長い＝どのコマも必ず表示される
 */
const ULT_WIND = 0.055;
const ULT_POST_MIN = 0.06;
/** 移動中とみなす速度（ワールド単位/秒） */
const MOVE_EPS = 18;
/** 近接武器（体で振る）と、詠唱で放つ武器（サブ武器が撃ったときに詠唱の動作を出す） */
const MELEE = new Set(['slash', 'axe', 'spear', 'demonblade']);
const CASTED = new Set(['bolt', 'lightning', 'meteor', 'frost', 'gravity', 'starfall', 'familiar', 'skull', 'orbit', 'quake']);

/**
 * 合計時間 total（秒）を n コマへ。spec の ms がコマ数と同じならその比率で配分。
 * 合わないときは等分（total が無ければ 1 コマ ms0 ミリ秒＝素材の preview_frame_ms、それも無ければ 0.1 秒）
 */
function frameTimes(spec, n, total, ms0) {
  const ms = spec && spec.ms && spec.ms.length === n ? spec.ms : null;
  const base = ms ? ms.reduce((a, v) => a + v, 0) / 1000 : 1;
  const one = ms0 > 0 ? ms0 / 1000 : 0.1;
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = ms ? (ms[i] / 1000) * (total === undefined ? 1 : total / base) : (total === undefined ? one : total / n);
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
/** 魔弾の本数（エンジンの魔弾と同じ数え方。進化後は 1 発ずつ連射）。見た目の選択だけに使う */
function shotCount(b, w) {
  const add = (b.st && b.st.amount) || 0;
  if (w.evolved && w.beh === 'bolt') return 1 + Math.floor(add / 2);
  return Math.max(1, (w.p && w.p.amount ? w.p.amount : 1) + add);
}
/** 魔弾の狙い（最も近い敵 600 以内）の左右。いなければ今の向きのまま（弾はばらばらの方向へ飛ぶ） */
function shotFace(b, cur) {
  const p = b.player;
  const e = typeof b.nearestEnemy === 'function' ? b.nearestEnemy(p.x, p.y, 600) : null;
  if (!e) return cur;
  const dx = e.x - p.x, d = Math.hypot(dx, e.y - p.y) || 1;
  return Math.abs(dx / d) < 0.17 ? cur : dx > 0 ? 1 : -1;
}

export class HeroAnimator {
  constructor(profile = 'sword') { this.setProfile(profile); this.reset(); }
  /** 再生設定を切り替える（'sword' | 'mage'） */
  setProfile(name) {
    this.profile = MOTION_PROFILES[name] ? name : 'sword';
    this.spec = MOTION_PROFILES[this.profile];
    // 汎用の再生設定（リオ・ミナ以外）。リオ（sword）・ミナ（mage）の処理は変えない
    this.generic = this.profile !== 'sword' && this.profile !== 'mage';
  }
  /** 汎用の再生設定では、コマ数が型と合わないシートを素材の 1 コマの時間で等分する */
  ms0(r) { return this.generic && r ? r.ms : undefined; }
  reset() {
    this.act = null; // 再生中の単発動作 { name, sheet, n, t, times, seq, total, face, prio, hit, end, cancel }
    this.phase = 0; this.gait = 'run'; this.spd = 0;
    this.px = null; this.py = 0; this.bt = null;
    this.hurtT = 0; this.dashT = 0; this.castWait = 0; this.idleT = 0; this.faceHold = 0;
    this.cd = new Map(); // 武器ごとの前回の残りクールダウン（撃った瞬間＝増えたとき）
    this.face = 1;
    this.stats = { frames: {} }; // 実際に表示したコマ（テスト・プレイテスト用）
    this.out = { anim: 'idle', sheet: 'idle', frame: 0, k: 0, face: 1 };
    // 演出の合図（回数。描画側が前回の値と比べて光などを出す）：主武器の発射・詠唱で杖を掲げた瞬間・必殺技で杖を掲げた瞬間
    this.sig = { shot: 0, castPeak: 0, ultPeak: 0 };
    this.castW = null;
    this.pulseR = new Map(); this.pulseWait = 0; this.allyN = 0; this.allyAtk = new WeakMap(); // 常駐型の武器（汎用の再生設定）
    this.orbOn = new WeakMap(); this.orbHit = new WeakMap(); // 守護星環（星環が出ているか・星が最後に当たった時刻）
  }

  /** 動作を開始する。resolve(name) → { name, n } | null（そのキャラにシートが無ければ開始しない） */
  start(name, resolve, opt = {}) {
    const r = resolve(name);
    if (!r) return null;
    const spec = this.spec[r.name] || {};
    let times, seq = null;
    if (opt.seq) { seq = opt.seq; times = opt.times; }
    else times = frameTimes(spec, r.n, opt.total, this.ms0(r));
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
  startUlt(dur, resolve, peak = null) {
    const r = resolve('ult');
    if (!r) return;
    const D = Math.max(0.8, Math.min(2.2, dur || 1.2));
    if (this.generic && Number.isInteger(peak) && peak > 0 && peak < r.n) {
      // 汎用で「放つ」コマ（peak）が決まっているキャラ：溜め（peak より前）を短く通し、放つコマに入った瞬間を描画側へ知らせる
      //   （必殺技の提供エフェクトをそこで出す）。溜めの 1 コマは 30fps の 1 フレームより長く、放った後は必殺技の時間に収める
      const ms = (r.ms || 85) / 1000;
      const post = r.n - peak;
      const tp = Math.max(ULT_POST_MIN, Math.min(ms * 1.25, (D - peak * ULT_WIND) / post));
      const times = [];
      for (let i = 0; i < r.n; i++) times.push(i < peak ? ULT_WIND : tp);
      const seq = times.map((_, i) => i);
      const a = this.start('ult', resolve, { seq, times, prio: 5, cancel: Math.max(peak + 1, Math.floor(r.n * 0.75)) });
      if (a) a.peakT = peak * ULT_WIND;
      return;
    }
    if (this.generic) {
      // 汎用：溜め → 発動 → 構え直しを 1 回通す（素材の 1 コマの時間を少しゆっくり。必殺技の時間を超えない）
      const total = Math.min(D, r.n * ((r.ms || 85) / 1000) * 1.25);
      this.start('ult', resolve, { total, prio: 5, cancel: Math.max(1, Math.floor(r.n * 0.75)) });
      return;
    }
    if (this.profile === 'mage' && r.n === 12) {
      // 魔術師（ミナ「ちいさな流星」2.2 秒）：溜め → 杖を振り上げる → 掲げたまま（流星が降る間）→ 構え直し
      const wind = Math.min(0.3, D * 0.14), rise = Math.min(0.18, D * 0.08), rec = Math.min(0.3, D * 0.14);
      const hold = Math.max(0.2, D - wind - rise - rec);
      const cycles = Math.max(1, Math.round(hold / 0.5));
      const seq = [0, 1, 2, 3, 4, 5];
      for (let c = 0; c < cycles; c++) seq.push(6, 7, 8, 9);
      seq.push(10, 11);
      const times = seq.map((f, i) => (i < 4 ? wind / 4 : i < 6 ? rise / 2 : i < seq.length - 2 ? hold / (4 * cycles) : rec / 2));
      // 移動すると、杖を掲げる 1 周目のあとで走りに戻る（掲げたまま長く滑らないように）
      const a = this.start('ult', resolve, { seq, times, prio: 5, cancel: Math.min(seq.length - 2, 10) });
      if (a) a.peakT = wind + rise;
      return;
    }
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
    if (this.profile === 'mage' || this.generic) {
      // 魔術師・汎用：立ち止まって撃った後は、狙った向きのまま待つ（撃つたびに振り返らない）。動き出したら進む向きへ
      if (p.moving) this.faceHold = 0;
      this.face = this.faceHold || p.face || 1;
    } else this.face = p.face || 1;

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
    const drv = this.generic ? driverIndex(ws) : -1;
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i];
      const prev = this.cd.has(w) ? this.cd.get(w) : w.cdT;
      const fired = w.cdT > prev + 0.02; // 撃つとクールダウンが戻る
      this.cd.set(w, w.cdT);
      if (this.profile === 'mage') {
        if (i === 0) a = this.shoot(b, w, fired, a, moving, resolve);
        else if (CASTED.has(w.beh)) a = this.castAhead(b, w, fired, a, moving, resolve);
        continue;
      }
      if (this.generic) {
        if (i === drv) a = this.drive(b, w, fired, a, moving, resolve);
        else if (w.beh === 'orbit') a = this.orbitCast(b, w, a, moving, resolve, i === 0 && drv < 0);
        else if (CASTED.has(w.beh)) a = this.castAhead(b, w, fired, a, moving, resolve);
        continue;
      }
      if (i === 0 && MELEE.has(w.beh)) a = this.melee(b, w, fired, a, moving, resolve);
      else if (fired && CASTED.has(w.beh)) a = this.cast(a, moving, resolve, ws[0] && MELEE.has(ws[0].beh) ? ws[0].cdT : 99);
    }
    if (this.generic) a = this.summonCast(b, a, moving, resolve, drv);
    this.castWait = Math.max(0, this.castWait - gdt);
    this.pulseWait = Math.max(0, this.pulseWait - gdt);
    // 動作の途中でも、移動入力があれば走りに戻れる（足を止めたまま滑らない）
    if (a && a.cancel !== undefined && moving && !inDash) {
      const idx = this.seqIndex(a);
      if (idx >= a.cancel) a = this.act = null;
    }
    if (a) {
      if ((this.profile === 'mage' || this.generic) && !p.moving && (a.name === 'attack' || a.name === 'combo')) this.faceHold = a.face;
      // 杖を掲げたコマ（詠唱・必殺技）に入った瞬間を描画側へ知らせる（光・魔法陣・流星の演出を合わせる）
      if (a.peakT !== undefined && !a.peaked && a.t >= a.peakT - 1e-7) { a.peaked = true; this.sig[a.name === 'ult' ? 'ultPeak' : 'castPeak']++; }
      return this.emitAct(O, a);
    }
    // 6) 歩行・走行：進んだ距離でコマを進める
    if (moving) {
      const ratio = this.spd / ((b.st && b.st.move) || 150);
      if (this.gait === 'run' && ratio < 0.5) this.gait = 'walk';
      else if (this.gait === 'walk' && ratio > 0.62) this.gait = 'run';
      const r = resolve(this.gait);
      if (r) {
        const spec = this.spec[r.name] || this.spec.run;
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
    const ms = (this.spec.idle.ms || 170) / 1000;
    return this.emit(O, 'idle', r ? r.name : 'idle', Math.floor(this.idleT / ms) % n, 0, this.face);
  }

  /** 主武器（近接）の予備動作・振り抜き・構え直し */
  melee(b, w, fired, a, moving, resolve) {
    const p = b.player;
    if (b.phase !== 'play' || p.dead) return a;
    const name = (this.generic ? ownCount(w) : slashCount(b, w)) >= 2 ? 'combo' : 'attack';
    const r = resolve(name);
    if (!r) return a;
    const spec = this.spec[r.name] || {};
    const hit = spec.hit !== undefined && spec.ms && spec.ms.length === r.n ? spec.hit : Math.floor(r.n / 2);
    // 攻撃が速いとき（狂戦士化など）は全体を縮める（コマは飛ばさない）
    const cd = Math.max(0.05, (w.p ? w.p.cd : 1) * ((b.st && b.st.cdMul) || 1) * (p.buffs && p.buffs.berserk ? 0.5 : 1));
    let times = frameTimes(spec, r.n, undefined, this.ms0(r));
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
    if (!r || nextAttack < sum(frameTimes(this.spec[r.name] || {}, r.n, undefined, this.ms0(r))) + 0.03) return a;
    const na = this.start('cast', resolve, { prio: 1, cancel: 4 });
    if (na) this.castWait = 1.4;
    return na || a;
  }

  /**
   * 魔術師の主武器（魔弾など、撃ち出す武器）：杖を振り上げるコマ（hit）を発射の瞬間に合わせる。
   *   立ち止まっているとき … 残りクールダウンから溜めを始め、発射でぴったり振り上げる → 残心 → 構え直し
   *   移動中 … 攻撃の動作を始めず走りのまま（杖先の光と弾だけ。足を止めて滑らない）
   *   3 発以上（魔弾 Lv4 以降）・進化後 … 連続攻撃（杖を突き出すコマ hits の 1 つずつを 1 発ずつの発射に合わせる）
   *   詠唱中 … 詠唱を続ける（魔弾は掲げた杖の先から出る演出だけ）
   */
  shoot(b, w, fired, a, moving, resolve) {
    const p = b.player;
    if (fired) this.sig.shot++;
    if (b.phase !== 'play' || p.dead) return a;
    if (a && a.name === 'cast') return a;
    const mine = !!(a && a.cycle === w && (a.name === 'attack' || a.name === 'combo'));
    const name = w.evolved || (this.generic ? ownCount(w) : shotCount(b, w)) >= 3 ? 'combo' : 'attack';
    const r = resolve(name);
    if (!r) return a;
    const spec = this.spec[r.name] || {};
    const fit = !!(spec.ms && spec.ms.length === r.n);
    const hits = fit ? (spec.hits || [spec.hit !== undefined ? spec.hit : Math.floor(r.n / 2)]) : [Math.floor(r.n / 2)];
    const last = hits[hits.length - 1];
    // 攻撃が速いとき（ハースト・狂戦士化など）は全体を縮める（コマは飛ばさない）
    const cd = Math.max(0.05, (w.p ? w.p.cd : 1) * ((b.st && b.st.cdMul) || 1) * (p.buffs && p.buffs.berserk ? 0.5 : 1));
    let times = frameTimes(spec, r.n, undefined, this.ms0(r));
    const scale = Math.max(0.5, Math.min(1, (cd * 0.9) / sum(times)));
    times = times.map((v) => v * scale);
    // 何発も出るとき：魔弾は 0.07 秒おき（進化後はクールダウンごと）に 1 発ずつ → 突き出すコマをそれぞれの発射に合わせる
    if (hits.length > 1) {
      const gap = this.generic ? (SHOT_GAP[w.beh] || 0.07) : w.evolved ? cd : 0.07;
      for (let k = 0; k + 1 < hits.length; k++) {
        const per = Math.max(0.035, gap / (hits[k + 1] - hits[k]));
        for (let i = hits[k]; i < hits[k + 1]; i++) times[i] = per;
      }
    }
    const hitT = hits.map((h) => sum(times, 0, h));
    const free = !a || (mine && a.t >= a.end - 0.001);
    const mk = (t, didFire) => {
      const na = this.start(name, resolve, { prio: 2, t, face: shotFace(b, this.face) });
      if (!na) return a;
      na.times = times; na.seq = times.map((_, i) => i); na.total = sum(times); na.end = na.total; na.cycle = w;
      na.hit = hitT[0]; na.hitT = hitT; na.lastHit = last; na.shot = didFire ? 1 : 0; na.fired = !!didFire;
      // 溜めの間は動き出したらすぐ走りへ。発射後は最後の発射のコマまで見せてから
      na.cancel = didFire ? last + 1 : 0;
      return na;
    };
    if (fired) {
      if (mine && !a.fired && Math.abs(a.t - a.hitT[0]) < 0.09) {
        a.t = a.hitT[0]; a.fired = true; a.shot = 1; a.cancel = last + 1; a.face = shotFace(b, a.face);
        return a;
      }
      // 進化後の連射：連続攻撃の途中なら、次の突き出しのコマへ
      if (mine && a.fired && w.evolved && a.shot < a.hitT.length && Math.abs(a.t - a.hitT[a.shot]) < 0.12) {
        a.t = Math.max(a.t, a.hitT[a.shot]); a.shot++;
        return a;
      }
      if (moving) return a;
      if (free || (a && a.prio <= 2)) return mk(hitT[0], true);
      return a;
    }
    if (moving) return a;
    const remain = w.cdT;
    if (remain > 0 && remain <= hitT[0] && (free || (a && a.prio < 1))) {
      if (mine && !a.fired) return a; // すでに溜め中
      return mk(hitT[0] - remain, false);
    }
    return a;
  }
  /**
   * 魔術師のサブ武器（魔法）：撃つ少し前から詠唱を始め、杖を掲げるコマ（peak）で魔法が出るように合わせる。
   *   立ち止まっていて、何もしていないか通常攻撃の残心（発射後）のときだけ。連発はしない（1.4 秒あける）
   */
  castAhead(b, w, fired, a, moving, resolve) {
    const p = b.player;
    const cur = a && a.name === 'cast' && a.cycle === w ? a : null;
    if (fired) {
      if (cur && !cur.fired && Math.abs(cur.t - cur.peakT) < 0.12) { cur.t = Math.max(cur.t, cur.peakT); cur.fired = true; }
      return a;
    }
    if (moving || this.castWait > 0 || b.phase !== 'play' || p.dead) return a;
    const r = resolve('cast');
    if (!r) return a;
    const spec = this.spec[r.name] || {};
    const times = frameTimes(spec, r.n, undefined, this.ms0(r));
    const peak = spec.peak !== undefined && spec.ms && spec.ms.length === r.n ? spec.peak : Math.floor(r.n / 2);
    const peakT = sum(times, 0, peak);
    if (!(w.cdT > 0 && w.cdT <= peakT)) return a;
    // 通常攻撃の発射後（残心・構え直し）なら詠唱に切り替えてよい。溜め・発射の途中は邪魔しない
    if (a) {
      const after = (a.name === 'attack' || a.name === 'combo') && a.fired && a.lastHit !== undefined && this.seqIndex(a) > a.lastHit;
      if (!after) return a;
    }
    const na = this.start('cast', resolve, { prio: 1, t: peakT - w.cdT, face: this.face });
    if (!na) return a;
    na.cycle = w; na.peakT = peakT; na.fired = false; na.cancel = spec.cancel !== undefined ? spec.cancel : r.n;
    this.castWait = 1.4; this.castW = w; // 描画側が杖先の光の色に使う
    return na;
  }

  /** 汎用の再生設定：攻撃の動作を合わせる武器の種類ごとに、近接（リオと同じ）・射撃（ミナと同じ）・常駐型 */
  drive(b, w, fired, a, moving, resolve) {
    if (SWING.has(w.beh)) return this.melee(b, w, fired, a, moving, resolve);
    if (SHOTS.has(w.beh)) return this.shoot(b, w, fired, a, moving, resolve);
    return this.pulse(b, w, a, moving, resolve);
  }
  /**
   * 常駐型の武器（聖域・炎の轍）：次の発動までの残り時間から予備動作を始め、攻撃のコマを発動の瞬間に合わせる。
   *   立ち止まっていて何もしていないときだけ。発動のたびではなく PULSE_GAP 秒に 1 回。強化（Lv5 以上・進化）すると連続攻撃
   */
  pulse(b, w, a, moving, resolve) {
    const p = b.player;
    const remain = w.beh === 'aura' ? (w.tickT || 0) : w.cdT;
    const prevR = this.pulseR.has(w) ? this.pulseR.get(w) : remain;
    this.pulseR.set(w, remain);
    if (b.phase !== 'play' || p.dead) return a;
    const pulsed = remain > prevR + 0.02; // 発動すると残り時間が戻る
    const cur = a && a.cycle === w && (a.name === 'attack' || a.name === 'combo') ? a : null;
    if (pulsed && cur && !cur.fired && Math.abs(cur.t - cur.hit) < 0.12) { cur.t = Math.max(cur.t, cur.hit); cur.fired = true; return a; }
    if (moving || this.pulseWait > 0 || a) return a;
    const name = w.evolved || w.lv >= 5 ? 'combo' : 'attack';
    const r = resolve(name);
    if (!r) return a;
    const spec = this.spec[r.name] || {};
    const fit = !!(spec.ms && spec.ms.length === r.n);
    const hit = fit && spec.hit !== undefined ? spec.hit : Math.floor(r.n / 2);
    const hitAt = sum(frameTimes(spec, r.n, undefined, this.ms0(r)), 0, hit);
    if (!(remain > 0 && remain <= hitAt)) return a;
    const na = this.start(name, resolve, { prio: 2, t: hitAt - remain, face: shotFace(b, this.face) });
    if (!na) return a;
    na.cycle = w; na.hit = hitAt; na.fired = false; na.lastHit = hit; na.cancel = 0;
    this.pulseWait = PULSE_GAP;
    return na;
  }
  /**
   * 初期武器が小精霊（召喚）のキャラ：精霊が増えた（呼び出した）とき、立ち止まっていれば詠唱。
   *   精霊が敵を攻撃したとき、立ち止まっていて何もしていなければ「指示する」攻撃の動作（PULSE_GAP 秒に 1 回。強化で連続攻撃）。
   *   見た目だけ（精霊の攻撃・ダメージはエンジンのまま）。サブ武器（射撃・近接）を持てば、攻撃の動作はそちらの発射に合わせる
   */
  summonCast(b, a, moving, resolve, drv) {
    const w0 = (b.weapons || [])[0];
    if (!w0 || w0.beh !== 'familiar' || !b.allies) return a;
    let n = 0, struck = false;
    for (const x of b.allies) {
      if (x.weapon !== w0) continue;
      n++;
      const prev = this.allyAtk.has(x) ? this.allyAtk.get(x) : x.atkT;
      if (x.atkT > prev + 0.02) struck = true; // 攻撃すると間隔が戻る
      this.allyAtk.set(x, x.atkT);
    }
    const grew = n > this.allyN;
    this.allyN = n;
    if (a || moving || b.phase !== 'play' || b.player.dead) return a;
    if (grew) {
      const na = this.start('cast', resolve, { prio: 1, cancel: 4 });
      if (na) this.castWait = Math.max(this.castWait, 1.4);
      return na || a;
    }
    if (!struck || drv > 0 || this.pulseWait > 0) return a;
    const name = w0.evolved || w0.lv >= 5 ? 'combo' : 'attack';
    const na = this.start(name, resolve, { prio: 2, face: shotFace(b, this.face), cancel: 0 });
    if (na) this.pulseWait = PULSE_GAP;
    return na || a;
  }

  /**
   * 守護星環（自分の周りを星が回る。撃つ瞬間が無い）：
   *   星環が現れる少し前から詠唱を始め、手を掲げるコマ（peak）が星の現れる瞬間に重なるようにする（主武器でもサブ武器でも）。
   *   主武器のときは、星が敵に当たったとき、立ち止まっていて何もしていなければ「星を操る」攻撃の動作
   *   （PULSE_GAP 秒に 1 回。強化（Lv5 以上・進化）で連続攻撃。サブ武器（射撃・近接）を持てば攻撃の動作はそちらに合わせる）。
   *   見た目だけ（星の出現・当たり・ダメージはエンジンのまま。出現までの時間はエンジンと同じ式で読むだけ）
   */
  orbitCast(b, w, a, moving, resolve, main) {
    const p = b.player;
    let top = this.orbHit.has(w) ? this.orbHit.get(w) : 0, struck = false;
    if (w.hit) for (const v of w.hit.values()) if (v > top) { top = v; struck = true; } // 当たると「次に当てられる時刻」が更新される
    this.orbHit.set(w, top);
    const on = !!w.active, was = this.orbOn.has(w) ? this.orbOn.get(w) : on;
    this.orbOn.set(w, on);
    if (b.phase !== 'play' || p.dead) return a;
    const cur = a && a.name === 'cast' && a.cycle === w ? a : null;
    if (on && !was) {
      if (cur && !cur.fired && Math.abs(cur.t - cur.peakT) < 0.12) { cur.t = Math.max(cur.t, cur.peakT); cur.fired = true; }
      return a;
    }
    if (!on) {
      if (w.p.permanent || moving || a || this.castWait > 0) return a;
      const r = resolve('cast');
      if (!r) return a;
      const st = b.st || {};
      const period = (w.p.dur || 1) * (st.dur || 1) + w.p.cd * (st.cdMul || 1);
      const remain = period - ((w.timer || 0) % period);
      const spec = this.spec[r.name] || {};
      const peak = spec.peak !== undefined && spec.ms && spec.ms.length === r.n ? spec.peak : Math.floor(r.n / 2);
      const peakT = sum(frameTimes(spec, r.n, undefined, this.ms0(r)), 0, peak);
      if (!(remain > 0 && remain <= peakT)) return a;
      const na = this.start('cast', resolve, { prio: 1, t: peakT - remain, face: this.face });
      if (!na) return a;
      na.cycle = w; na.peakT = peakT; na.fired = false; na.cancel = spec.cancel !== undefined ? spec.cancel : r.n;
      this.castWait = 1.4; this.castW = w;
      return na;
    }
    if (!main || !struck || moving || a || this.pulseWait > 0) return a;
    const name = w.evolved || w.lv >= 5 ? 'combo' : 'attack';
    const na = this.start(name, resolve, { prio: 2, face: shotFace(b, this.face), cancel: 0 });
    if (na) this.pulseWait = PULSE_GAP;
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
    const times = frameTimes(this.spec[r.name] || {}, r.n, undefined, this.ms0(r));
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
