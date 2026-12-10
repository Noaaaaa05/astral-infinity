// =============================================================
// キャラクター描画の骨格・ポーズ・アニメーション
//   ・31人それぞれの体格（身長・頭身・肩幅・手足の長さ・浮遊）と衣装は
//     charDesigns.js の個別デザインで決まる。ここは共通の骨格と動きだけを持つ。
//   ・mode: 'chibi'（戦闘用のデフォルメ）/ 'art'（ガチャ・詳細用の等身の高い立ち絵）
//   ・原点は足元中央、右向き。
//   画像素材（assets/characters/…）がある場合は呼び出し側でそちらを優先する。
// =============================================================
import { tierOf } from '../data/rarity.js';
import { ELEMENTS } from '../data/elements.js';
import { weaponDrawer, weaponKindOf, HELD_SCALE, setHeldMode, BOW_TIPS } from './weaponArt.js';
import { OUT, TAU, shade, rgba, rad, fo, ik, limb, segPart, hand, shoe, headPath, eye, mouth, brow, glow, band, pl, ell } from './charParts.js';
import { DESIGNS, fallbackDesign } from './charDesigns.js';

/** アニメーションごとのフレーム数 */
export const HERO_ANIMS = { idle: 4, walk: 6, run: 6, attack: 3, combo: 3, dash: 2, dodge: 2, cast: 3, summon: 3, ult: 3, hurt: 2, death: 3, victory: 3, awaken: 3, hero: 1 };

const EYE_SIZE = { big: [0.25, 0.56], round: [0.23, 0.5], sharp: [0.24, 0.44], calm: [0.24, 0.46], cat: [0.24, 0.5], fierce: [0.23, 0.46], narrow: [0.13, 0.16], glow: [0.19, 0.24], closed: [0.22, 0.3] };

// ------------------------------------------------------------
// 体格
// ------------------------------------------------------------
const infoCache = new Map();
export function heroInfo(def, art = false) {
  const key = def.id + (art ? '#a' : '#c');
  let I = infoCache.get(key);
  if (I) return I;
  const D = DESIGNS[def.id] || fallbackDesign(def);
  const b = D.body, L = def.look || {};
  const el = ELEMENTS[def.element] || ELEMENTS.light;
  const leg = b.leg * (art ? 1.48 : 1);
  I = {
    def, D, id: def.id, art, t: tierOf(def.rarity), ec: el.color, ec2: el.color2 || el.color,
    k: b.k || 1,
    hr: b.hr * (art ? 0.7 : 1),
    T: b.torso * (art ? 1.22 : 1),
    S: b.sh * (art ? 1.04 : 1), W: b.wa * (art ? 1.02 : 1), H: b.hip * (art ? 1.04 : 1),
    leg, thigh: leg * 0.52, shin: leg * 0.48,
    arm: (b.arm || b.torso * 1.02) * (art ? 1.27 : 1),
    aw: b.aw || 3.3, lw: b.lw || 3.8,
    neck: (b.neck === undefined ? 1.2 : b.neck) * (art ? 1.7 : 1),
    hover: (b.hover || 0) * (art ? 1.3 : 1),
    hunch: b.hunch || 0,
    col: Object.assign({ skin: L.skin, hair: L.hair, eye: L.eye, out: L.outfit, trim: L.trim, cape: L.cape || shade(L.outfit || '#444466', -0.3), gold: '#ffd34f' }, D.col || {}),
    wid: D.weapon, wid2: D.weapon2 || null,
  };
  I.wkind = weaponKindOf(I.wid);
  infoCache.set(key, I);
  return I;
}

// ------------------------------------------------------------
// ポーズ
//   fh/bh：前・後ろの手の位置（肩からの相対、腕の長さ単位）または 'grip:d'（武器の柄を両手持ち）
//   wa/wb：武器の角度（0 で切っ先が上、正で前へ倒れる）
//   ff/bf：前・後ろの足（腰からの相対 x、持ち上げ量）※脚の長さ単位
// ------------------------------------------------------------
const ST = {
  ready: { fh: [0.5, 0.42], wa: 0.55, bh: [-0.14, 0.9], ff: [0.3, 0], bf: [-0.28, 0], lean: 0.03 },
  shoulder: { fh: [0.45, 0.28], wa: -1.2, bh: [-0.3, 0.78], ff: [0.36, 0], bf: [-0.36, 0], lean: 0.02 },
  crouch: { fh: [0.66, 0.52], wa: 2.5, bh: [0.32, 0.62], wb: 2.7, ff: [0.5, 0], bf: [-0.44, 0], lean: 0.3, drop: 0.24 },
  archer: { fh: [0.62, 0.3], wa: 0.08, bh: [0.02, 0.85], ff: [0.3, 0], bf: [-0.32, 0], lean: -0.02 },
  castReady: { fh: [0.42, -0.12], wa: 0.14, bh: [-0.3, 0.62], ff: [0.22, 0], bf: [-0.22, 0] },
  hug: { fh: [0.42, 0.52], wa: 0, bh: [0.46, 0.5], ff: [0.18, 0], bf: [-0.18, 0] },
  guard: { fh: [0.44, 0.5], wa: 0.04, bh: [0.42, 0.45], ff: [0.3, 0], bf: [-0.3, 0] },
  regalCast: { fh: [0.44, 0.3], wa: 0.06, bh: [-0.26, 0.56], ff: [0.16, 0], bf: [-0.14, 0] },
  reaper: { fh: [0.42, 0.5], wa: -0.42, bh: 'grip:10', ff: [0.28, 0], bf: [-0.3, 0], lean: 0.06 },
  lowStance: { fh: [0.7, 0.45], wa: 2.35, bh: [-0.64, 0.42], ff: [0.56, 0], bf: [-0.5, 0], lean: 0.26, drop: 0.16 },
  brute: { fh: [0.36, 0.84], wa: -2.1, bh: [0.12, 0.8], ff: [0.36, 0], bf: [-0.38, 0], lean: 0.14, drop: 0.06 },
  prayer: { fh: [0.52, 0.34], wa: 0, bh: [0.34, 0.16], ff: [0.16, 0], bf: [-0.14, 0] },
  lance: { fh: [0.55, 0.48], wa: 1.2, bh: 'grip:13', ff: [0.42, 0], bf: [-0.4, 0], lean: 0.08, drop: 0.05 },
  conductor: { fh: [0.72, 0.14], wa: 0, bh: [-0.42, 0.3], ff: [0.2, 0], bf: [-0.2, 0] },
  cheer: { fh: [0.44, -0.04], wa: 0.22, bh: [-0.32, 0.62], ff: [0.2, 0], bf: [-0.22, 0] },
  brawler: { fh: [0.56, 0.04], bh: [0.5, 0.14], ff: [0.42, 0], bf: [-0.46, 0], lean: 0.12, drop: 0.09 },
  king: { fh: [0.56, 0.56], wa: -0.06, bh: [-0.34, 0.5], ff: [0.3, 0], bf: [-0.3, 0] },
  archerElegant: { fh: [0.72, 0.22], wa: 0.18, bh: [-0.22, 0.56], ff: [0.25, 0], bf: [-0.3, 0] },
  grimoire: { fh: [0.62, 0.32], wa: 0, bh: [-0.3, 0.02], ff: [0.22, 0], bf: [-0.22, 0] },
  regal: { fh: [0.56, 0.46], wa: 0, bh: [-0.32, 0.46], ff: [0.15, 0], bf: [-0.15, 0] },
  lich: { fh: [0.46, 0.5], wa: -0.35, bh: [0.32, -0.12], ff: [0.1, 0], bf: [-0.1, 0] },
  seraph: { fh: [0.42, 0.44], wa: Math.PI, bh: 'grip:-3', ff: [0.1, 0], bf: [-0.1, 0] },
  demon: { fh: [0.5, 0.8], wa: 2.35, bh: [-0.32, 0.74], ff: [0.34, 0], bf: [-0.36, 0], lean: 0.08 },
  cosmic: { fh: [0.76, 0.12], wa: 0, bh: [-0.66, 0.16], ff: [0.1, 0], bf: [-0.1, 0] },
  creator: { fh: [0.56, -0.42], wa: 0, bh: [-0.56, 0.3], ff: [0.1, 0], bf: [-0.1, 0] },
  void: { fh: [0.32, 0.92], wa: 0, bh: [-0.28, 0.88], ff: [0.05, 0], bf: [-0.05, 0], tilt: 0.18 },
};
// 攻撃モーション（3フレーム）。c は連撃の2段目
const MO = {
  swing: {
    a: [{ fh: [-0.15, -0.55], wa: -2.3, lean: -0.06 }, { fh: [0.86, 0.25], wa: 1.85, lean: 0.2, ff: [0.48, 0], bf: [-0.42, 0] }, { fh: [0.6, 0.68], wa: 2.6, lean: 0.22, ff: [0.48, 0], bf: [-0.42, 0] }],
    c: [{ fh: [0.55, 0.72], wa: 2.6, lean: 0.1 }, { fh: [0.86, -0.05], wa: 0.5, lean: 0.16, ff: [0.45, 0], bf: [-0.4, 0] }, { fh: [0.35, -0.62], wa: -0.4, lean: 0.05 }],
  },
  heavy: {
    a: [{ fh: [-0.05, -0.8], wa: -2.7, lean: -0.12, bh: 'grip:7' }, { fh: [0.78, 0.4], wa: 2.0, lean: 0.28, drop: 0.12, bh: 'grip:7', ff: [0.5, 0], bf: [-0.46, 0] }, { fh: [0.64, 0.82], wa: 2.75, lean: 0.34, drop: 0.18, bh: 'grip:7', ff: [0.5, 0], bf: [-0.46, 0] }],
    c: [{ fh: [-0.45, 0.4], wa: -1.6, lean: -0.05, bh: 'grip:7' }, { fh: [0.9, 0.22], wa: 1.45, lean: 0.22, bh: 'grip:7', ff: [0.48, 0], bf: [-0.44, 0] }, { fh: [0.55, 0.05], wa: 0.6, lean: 0.1, bh: 'grip:7' }],
  },
  stab: {
    a: [{ fh: [0.12, 0.46], wa: 1.5, lean: 0.04, bh: [-0.2, 0.5] }, { fh: [1.0, 0.3], wa: 1.62, lean: 0.28, bh: [-0.56, 0.42], ff: [0.56, 0], bf: [-0.5, 0] }, { fh: [0.76, 0.45], wa: 1.9, lean: 0.2, bh: [-0.4, 0.5] }],
    c: [{ fh: [0.2, 0.5], wa: 2.4, bh: [0.2, 0.42], wb: 1.6 }, { fh: [0.3, 0.56], wa: 2.4, bh: [0.96, 0.3], wb: 1.6, lean: 0.28, ff: [0.55, 0], bf: [-0.5, 0] }, { fh: [0.76, 0.36], wa: 1.7, bh: [0.6, 0.46], wb: 1.9, lean: 0.2 }],
  },
  thrust: {
    a: [{ fh: [-0.05, 0.42], wa: 1.5, lean: -0.06, bh: 'grip:12' }, { fh: [1.0, 0.28], wa: 1.55, lean: 0.26, bh: 'grip:12', ff: [0.56, 0], bf: [-0.5, 0] }, { fh: [0.82, 0.32], wa: 1.52, lean: 0.18, bh: 'grip:12' }],
    c: [{ fh: [0.5, 0.62], wa: 2.2, bh: 'grip:12' }, { fh: [0.92, 0.0], wa: 0.9, lean: 0.18, bh: 'grip:12', ff: [0.5, 0], bf: [-0.46, 0] }, { fh: [0.7, 0.2], wa: 1.3, lean: 0.12, bh: 'grip:12' }],
  },
  draw: {
    a: [{ fh: [0.92, 0.18], wa: 0.1, bh: [0.4, 0.14], draw: 0.5 }, { fh: [0.95, 0.16], wa: 0.08, bh: [0.04, 0.14], draw: 1 }, { fh: [0.95, 0.16], wa: 0.08, bh: [-0.26, 0.05], draw: 0 }],
  },
  cast: {
    a: [{ fh: [0.36, -0.32], wa: 0.15, cast: 0.5 }, { fh: [0.88, 0.02], wa: 1.0, cast: 1, lean: 0.1 }, { fh: [0.72, 0.15], wa: 0.75, cast: 0.7 }],
  },
  book: {
    a: [{ fh: [0.64, 0.2], cast: 0.5 }, { fh: [0.82, 0.05], bh: [0.56, -0.26], cast: 1, lean: 0.08 }, { fh: [0.76, 0.12], bh: [0.2, 0.2], cast: 0.6 }],
  },
  circle: {
    a: [{ fh: [0.56, 0.2], cast: 0.4 }, { fh: [0.98, 0.0], cast: 1, lean: 0.1 }, { fh: [0.86, 0.1], cast: 0.7 }],
  },
  sweep: {
    a: [{ fh: [-0.36, -0.26], wa: -2.3, lean: -0.08, bh: 'grip:9' }, { fh: [0.86, 0.42], wa: 2.0, lean: 0.22, bh: 'grip:9', ff: [0.5, 0], bf: [-0.46, 0] }, { fh: [0.36, 0.78], wa: 3.0, lean: 0.18, bh: 'grip:9' }],
  },
  punch: {
    a: [{ fh: [0.3, 0.2], bh: [0.62, 0.0] }, { fh: [1.05, 0.05], bh: [0.35, 0.2], lean: 0.26, ff: [0.56, 0], bf: [-0.5, 0] }, { fh: [0.4, 0.2], bh: [1.0, -0.05], lean: 0.22 }],
    c: [{ fh: [0.3, 0.42], bh: [0.5, 0.1] }, { fh: [0.76, -0.56], bh: [0.4, 0.2], lean: 0.1, drop: -0.05 }, { fh: [0.6, -0.3], bh: [0.45, 0.15] }],
  },
};

function arr(v) { return Array.isArray(v) ? v.slice() : v; }
export function heroPose(I, anim, f) {
  const D = I.D, st = ST[D.stance] || ST.ready;
  const P = {
    fh: arr(st.fh), bh: arr(st.bh), wa: st.wa || 0, wb: st.wb === undefined ? 0.4 : st.wb,
    ff: arr(st.ff), bf: arr(st.bf), lean: (st.lean || 0) + I.hunch, drop: st.drop || 0, bob: 0, lift: 0,
    tilt: st.tilt || 0, eye: 'open', mouth: null, wind: 0.15, sway: 0, cast: 0, flap: 0, aura: 0,
  };
  if (D.pose) for (const n in D.pose) P[n] = arr(D.pose[n]);
  const floating = I.hover > 0;
  const mo = MO[D.motion] || MO.swing;
  const apply = (k) => { for (const n in k) P[n] = arr(k[n]); };
  const heavy = (D.body.k || 1) >= 1.1 || D.heavy;
  if (anim === 'idle' || anim === 'hero') {
    const s = Math.sin(f / 4 * TAU);
    P.bob = floating ? s * 1.6 : s * 0.45; P.sway = s;
    if (Array.isArray(P.fh)) P.fh[1] += s * 0.02;
    if (Array.isArray(P.bh)) P.bh[1] -= s * 0.025;
    P.flap = 0.25 + s * 0.25;
    if (f === 3 && anim === 'idle') P.eye = 'blink';
    if (anim === 'hero' && D.hero) apply(D.hero);
  } else if (anim === 'walk' || anim === 'run') {
    const run = anim === 'run', ph = f / 6 * TAU, s = Math.sin(ph), cph = Math.cos(ph);
    if (floating) {
      P.bob = s * 1.2; P.lean += run ? 0.2 : 0.12; P.ff = [-0.04, 0]; P.bf = [-0.16, 0]; P.wind = run ? 1 : 0.6; P.flap = 0.5 + s * 0.5;
    } else {
      const stride = (run ? 0.46 : 0.34) * (heavy ? 0.8 : 1);
      P.ff = [st.ff[0] * 0.35 + stride * s, Math.max(0, cph) * (run ? 0.24 : 0.16)];
      P.bf = [st.bf[0] * 0.35 - stride * s, Math.max(0, -cph) * (run ? 0.24 : 0.16)];
      P.bob = -Math.abs(s) * I.leg * (heavy ? 0.06 : 0.045); P.lean += run ? 0.16 : 0.06;
      P.wind = run ? 0.9 : 0.5; P.flap = 0.3 + s * 0.3;
      if (Array.isArray(P.bh)) P.bh[0] += 0.22 * s * (run ? 1.4 : 1);
      if (Array.isArray(P.fh)) P.fh[1] += 0.04 * cph;
    }
    P.sway = s;
  } else if (anim === 'attack' || anim === 'combo') {
    const k = (anim === 'combo' && mo.c ? mo.c : mo.a)[Math.min(2, f)];
    apply(k);
    P.eye = 'fierce'; P.mouth = 'open'; P.wind = 0.6; P.flap = f === 1 ? 1 : 0.4;
    if (D.attack) apply(D.attack[Math.min(2, f)] || {});
  } else if (anim === 'cast' || anim === 'summon') {
    if (anim === 'cast') { P.bh = [0.58, -0.22 - f * 0.04]; P.cast = [0.5, 1, 0.8][f]; P.lean += 0.04; }
    else { P.bh = [0.18, -0.95]; P.cast = [0.6, 1, 0.9][f]; P.summon = 1; P.eye = f === 0 ? 'shut' : 'open'; }
    P.wind = 0.4; P.flap = 0.6;
  } else if (anim === 'ult') {
    if (f === 0) { P.drop += 0.1; P.fh = [0.3, 0.4]; P.bh = [0.25, 0.42]; P.eye = 'shut'; P.aura = 0.6; P.lean += 0.08; }
    else { P.fh = [0.32, -0.96]; P.wa = 0.06; P.bh = [-0.72, -0.28]; P.aura = 1; P.eye = 'fierce'; P.mouth = 'open'; P.flap = 1; P.wind = 1; P.lift = floating ? 4 : 0; }
    if (D.ult) apply(D.ult[Math.min(2, f)] || {});
  } else if (anim === 'victory') {
    P.fh = [0.3, -0.9]; P.wa = 0.06; P.bh = [-0.36, 0.42]; P.mouth = 'grin'; P.bob = f === 1 ? -1.5 : 0; P.flap = 0.8; P.wind = 0.4;
    if (D.victory) apply(D.victory);
  } else if (anim === 'dash') {
    P.lean += 0.42; P.ff = [0.62, 0.14 + f * 0.04]; P.bf = [-0.62, 0.28]; P.bh = [-0.72, 0.45]; P.wind = 1; P.bob = 1; P.eye = 'fierce'; P.flap = 1;
    if (Array.isArray(P.fh)) P.fh = [P.fh[0] * 0.6, P.fh[1] + 0.2];
  } else if (anim === 'dodge') {
    P.lean -= 0.22; P.ff = [0.38, 0.2]; P.bf = [-0.22, 0.1]; P.drop = -0.06; P.fh = [0.22, 0.38]; P.bh = [-0.5, 0.2]; P.wind = 0.7; P.flap = 1;
  } else if (anim === 'hurt') {
    P.lean -= 0.28; P.fh = [0.22, 0.6]; P.bh = [-0.5, 0.3]; P.eye = 'hurt'; P.mouth = 'open'; P.drop = 0.05; P.tilt = -0.2; P.wind = 0.5;
  } else if (anim === 'death') {
    P.eye = 'shut'; P.mouth = 'flat'; P.tilt = 0.35; P.fh = [0.3, 0.95]; P.bh = [-0.1, 0.95];
    P.drop = [0.25, 0.4, 0.45][f]; P.lean += [0.3, 0.5, 0.6][f]; P.ff = [0.4, 0]; P.bf = [-0.3, 0];
  } else if (anim === 'awaken') {
    P.lift = [0, 4, 7][f]; P.bh = [-0.7, -0.3]; P.fh = [0.6, -0.5]; P.aura = [0.4, 1, 1][f]; P.eye = f ? 'open' : 'shut'; P.flap = 1; P.wind = 0.8;
  }
  if (floating && anim !== 'death') P.drop = Math.min(P.drop, 0.05);
  // 肩に担ぐ武器は頭の後ろに描く（攻撃・決めポーズ以外）
  P.wBehind = !!D.wBehind && !['attack', 'combo', 'ult', 'victory', 'cast', 'summon', 'awaken'].includes(anim) && !(anim === 'hero' && D.hero && D.hero.wa !== undefined && !D.heroBehind);
  return P;
}

// ------------------------------------------------------------
// 描画の文脈（関節位置など）
// ------------------------------------------------------------
function heldScale(c, id) {
  const kind = weaponKindOf(id);
  return (HELD_SCALE[kind] || 0.8) * (c.D.wScale || 1) * (c.art ? 1.15 : 1);
}
// 装備中の武器を見た目に反映する。構え・モーションが破綻しない同系統の武器だけ差し替える
//   （攻撃性能・判定は戦闘エンジン側のスキル武器で決まり、ここは見た目のみ）
const FAMILY = { sword: 'blade', greatsword: 'blade', axe: 'blade', hammer: 'blade', dagger: 'short', scythe: 'pole', spear: 'pole', bow: 'bow', staff: 'rod', tome: 'tome', circle: 'circle', fist: 'fist' };
function heldWeapon(I, id) {
  if (!id || id === I.wid || !weaponDrawer(id)) return I.wid;
  const k = weaponKindOf(id);
  return k === I.wkind || (FAMILY[k] && FAMILY[k] === FAMILY[I.wkind]) ? id : I.wid;
}
function makeCtx(I, P, anim, f, opts) {
  const D = I.D;
  const floating = I.hover > 0 && anim !== 'death';
  const legLen = I.thigh + I.shin;
  const hipY = floating
    ? -(legLen * 0.96 + 1.2) - I.hover - P.lift + P.bob
    : -(legLen * (0.965 - P.drop)) - 1.2 + P.bob - P.lift;
  const c = {
    I, D, P, anim, f, art: I.art, col: I.col, t: I.t, ec: I.ec,
    T: I.T, S: I.S, W: I.W, H: I.H, hr: I.hr, neck: I.neck, leg: I.leg,
    hipX: 0, hipY, lean: P.lean, floating, wind: P.wind, sway: P.sway,
    u: 1 / I.hr, wid: heldWeapon(I, opts.weaponId), wid2: I.wid2,
  };
  c.fs = [I.S * 0.72, -I.T + 2.1];
  c.bs = [-I.S * 0.72, -I.T + 2.1];
  c.hx = 0.6 + (D.body.headFwd || 0); c.hy = -I.T - I.neck - I.hr * 0.9;
  c.tilt = P.tilt;
  // 髪が届く長さ（頭の半径単位）
  c.toWaist = (I.T * 0.62 + I.neck) / I.hr + 0.9;
  c.toHip = (I.T + I.neck) / I.hr + 0.9;
  const A = I.arm, l1 = A * 0.5, l2 = A * 0.5;
  const tgt = (s, h) => [s[0] + h[0] * A, s[1] + h[1] * A];
  const ft = Array.isArray(P.fh) ? tgt(c.fs, P.fh) : tgt(c.fs, [0.4, 0.5]);
  c.fp = ik(c.fs[0], c.fs[1], ft[0], ft[1], l1, l2, -1);
  let bt;
  if (typeof P.bh === 'string') {
    const d = parseFloat(P.bh.slice(5)) * heldScale(c, c.wid);
    bt = [c.fp[4] - Math.sin(P.wa) * d, c.fp[5] + Math.cos(P.wa) * d];
  } else bt = tgt(c.bs, P.bh || [0, 0.9]);
  c.bp = ik(c.bs[0], c.bs[1], bt[0], bt[1], l1, l2, -1);
  return c;
}

// ------------------------------------------------------------
// 部位の描画
// ------------------------------------------------------------
function up(g, c, fn) { g.save(); g.translate(c.hipX, c.hipY); g.rotate(c.lean); fn(); g.restore(); }
function inHead(g, c, fn) {
  if (!fn) return;
  g.save(); g.translate(c.hx, c.hy); g.rotate(c.tilt); g.scale(c.hr, c.hr); fn(g, c); g.restore();
}
function call(fn, g, c) { if (fn) fn(g, c); }

function drawFace(g, c) {
  const F = c.D.face || {}, u = c.u, I = c.I;
  const skin = I.col.skin;
  if (F.shape === 'none') return;
  if (F.ears === 'elf') { pl(g, [-0.45, 0.02, -1.45, -0.6, -0.58, 0.45]); fo(g, rad(g, skin, -0.8, 0, 0.7), 1.1 * u); }
  else if (!F.noEar) { ell(g, -0.56, 0.22, 0.2, 0.27, skin, 1.1 * u); g.strokeStyle = rgba('#000000', 0.25); g.lineWidth = 0.8 * u; g.beginPath(); g.arc(-0.55, 0.24, 0.1, 1.5, 4.6); g.stroke(); }
  headPath(g, F.shape || 'oval');
  fo(g, rad(g, skin, 0.15, -0.15, 1.4, 0.2, -0.16), 1.2 * u);
  if (F.blush) { ell(g, -0.12, 0.55, 0.2, 0.08, rgba('#ff7a8a', 0.4)); ell(g, 0.62, 0.55, 0.14, 0.07, rgba('#ff7a8a', 0.35)); }
  const st = c.P.eye || 'open';
  if (F.eyes && F.eyes !== 'none') {
    const sz = EYE_SIZE[F.eyes] || EYE_SIZE.round, k = c.art ? 0.96 : 1;
    const ew = (F.ew || sz[0]) * k, eh = (F.eh || sz[1]) * k, ey = F.ey === undefined ? 0.26 : F.ey;
    const col = F.eyeCol || I.col.eye;
    const style = F.eyes === 'closed' && st === 'fierce' ? 'calm' : F.eyes;
    if (!F.hideNear) eye(g, -0.08, ey, ew, eh, style, col, st, false, u);
    if (!F.hideFar) eye(g, 0.58, ey, ew, eh, style, col, st, true, u);
    const by = ey - eh * 0.7 - 0.12;
    brow(g, -0.08, by, F.brow, false, u, F.browCol);
    brow(g, 0.58, by, F.brow, true, u, F.browCol);
  }
  if (!F.noNose) { g.strokeStyle = rgba('#5a3a3a', 0.5); g.lineWidth = 0.9 * u; g.beginPath(); g.moveTo(0.7, 0.42); g.lineTo(0.74, 0.5); g.stroke(); }
  mouth(g, 0.4, 0.74, c.P.mouth || F.mouth || 'smile', u, F.mouthS || 1);
  if (F.marks) F.marks(g, c);
}

function drawHeld(g, c, id, x, y, ang) {
  const f = weaponDrawer(id);
  if (!f) return;
  const kind = weaponKindOf(id), s = heldScale(c, id);
  g.save(); g.translate(x, y);
  if (kind === 'tome') { g.translate(2.4, 1); g.rotate(c.D.tomeTilt || 0.1); g.scale(s * 0.95, s * 0.95); }
  else if (kind === 'circle') {
    const cs = s * (0.75 + c.P.cast * 0.45);
    g.translate(5 + c.P.cast * 4, 4); g.rotate(c.f * 0.4); g.scale(cs, cs * (c.D.circleFlat || 1));
  } else { g.rotate(ang); g.scale(s, s); }
  setHeldMode(true, kind === 'bow' && c.P.draw !== undefined);
  f(g);
  setHeldMode(false, false);
  g.restore();
}
/** 弓を引くときの弦と矢 */
function drawBowString(g, c) {
  const P = c.P;
  if (c.I.wkind !== 'bow' || P.draw === undefined) return;
  const tip = BOW_TIPS[c.wid] || [-1, -24], s = heldScale(c, c.wid), a = P.wa;
  const hx = c.fp[4], hy = c.fp[5];
  const tr = (x, y) => [hx + (x * Math.cos(a) - y * Math.sin(a)) * s, hy + (x * Math.sin(a) + y * Math.cos(a)) * s];
  const t1 = tr(tip[0], tip[1]), t2 = tr(tip[0], -tip[1]);
  const bx = c.bp[4], by = c.bp[5];
  const nock = P.draw > 0 ? [bx, by] : [(t1[0] + t2[0]) / 2, (t1[1] + t2[1]) / 2];
  g.strokeStyle = rgba('#ffffff', 0.9); g.lineWidth = 0.6; g.beginPath(); g.moveTo(t1[0], t1[1]); g.lineTo(nock[0], nock[1]); g.lineTo(t2[0], t2[1]); g.stroke();
  if (P.draw > 0) {
    const ex = hx + 9 * s;
    band(g, [nock[0], nock[1], ex, hy], 0.8, '#e8dcc0', 1);
    pl(g, [ex + 3, hy, ex - 0.5, hy - 1.6, ex - 0.5, hy + 1.6]); fo(g, c.t >= 2 ? c.ec : '#e8eef8', 0.6);
    if (P.draw >= 1) glow(g, ex, hy, 6, c.ec, 0.6);
  }
}

function drawArm(g, c, front) {
  const I = c.I, D = I.D, P = c.P, A = (front ? D.armF : D.armB) || D.arms || {};
  const p = front ? c.fp : c.bp;
  const dk = front ? 0 : -0.2;
  const wid = front ? c.wid : c.wid2;
  const wkind = wid ? weaponKindOf(wid) : null;
  if (front && D.preWeapon) D.preWeapon(g, c);
  if (wid && wkind !== 'fist' && !(front && P.wBehind)) drawHeld(g, c, wid, p[4], p[5], front ? P.wa : P.wb);
  if (!front && D.backHand) D.backHand(g, c, p);
  const skin = shade(I.col.skin, dk);
  const sl = shade(A.col || I.col.out, dk);
  const aw = I.aw;
  switch (A.kind) {
    case 'bare': limb(g, p, aw * 1.12, aw * 0.95, skin); break;
    case 'short': limb(g, p, aw * 1.05, aw * 0.9, skin); band(g, [p[0], p[1], p[0] + (p[2] - p[0]) * 0.75, p[1] + (p[3] - p[1]) * 0.75], aw * 1.35, sl); break;
    case 'wrap':
      limb(g, p, aw * 1.12, aw * 0.95, skin);
      g.strokeStyle = shade(A.wrap || '#f0e8d8', dk); g.lineWidth = 0.7;
      for (let t = 0.25; t < 0.95; t += 0.14) { const x = p[2] + (p[4] - p[2]) * t, y = p[3] + (p[5] - p[3]) * t; g.beginPath(); g.moveTo(x - aw * 0.5, y - 0.4); g.lineTo(x + aw * 0.5, y + 0.4); g.stroke(); }
      break;
    case 'bone': limb(g, p, aw * 0.7, aw * 0.55, shade('#e0dac8', dk), false); break;
    case 'void':
      limb(g, p, aw * 0.9, aw * 0.75, shade('#0c0a10', dk), false);
      g.strokeStyle = rgba(A.vein || '#ff1f3d', 0.85); g.lineWidth = 0.5; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.stroke();
      break;
    default: limb(g, p, aw * (A.puff || 1.15), aw * 1.0, sl);
  }
  if (A.gaunt) segPart(g, p, A.gauntFrom === undefined ? 0.3 : A.gauntFrom, 0.98, aw * 1.3, shade(A.gaunt, dk));
  if (A.elbow) ell(g, p[2], p[3], aw * 0.75, aw * 0.65, shade(A.elbow, dk), 0.9);
  if (A.cuff) segPart(g, p, 0.8, 0.94, aw * 1.25, shade(A.cuff, dk), 1);
  if (A.bell) { // 広い袖口
    const ex = p[2], ey = p[3], hx = p[4], hy = p[5], ax = hx - ex, ay = hy - ey, len = Math.hypot(ax, ay) || 1, nx = -ay / len, ny = ax / len, w = A.bell;
    const wind = (c.wind || 0) * 1.5;
    pl(g, [ex + ax * 0.25 + nx * aw * 0.55, ey + ay * 0.25 + ny * aw * 0.55, hx - ax * 0.05 + nx * w - wind, hy - ay * 0.05 + ny * w, hx - ax * 0.05 - nx * w - wind, hy - ay * 0.05 - ny * w, ex + ax * 0.25 - nx * aw * 0.55, ey + ay * 0.25 - ny * aw * 0.55]);
    fo(g, shade(A.col || I.col.out, dk - 0.05), 0.9);
    if (A.bellTrim) { g.strokeStyle = A.bellTrim; g.lineWidth = 0.9; g.beginPath(); g.moveTo(hx - ax * 0.05 + nx * w - wind, hy - ay * 0.05 + ny * w); g.lineTo(hx - ax * 0.05 - nx * w - wind, hy - ay * 0.05 - ny * w); g.stroke(); }
  }
  if (A.hook) A.hook(g, c, p, front);
  const hk = A.hand || 'mitt';
  const hcol = A.handCol ? shade(A.handCol, dk) : skin;
  if (wkind === 'fist') {
    g.save(); g.translate(p[4], p[5]); g.rotate(Math.atan2(p[5] - p[3], p[4] - p[2]) + Math.PI / 2); g.scale(0.8, 0.8);
    const fd = weaponDrawer(wid); if (fd) fd(g);
    g.restore();
  } else hand(g, p[4], p[5], aw * 0.66, hcol, hk, Math.atan2(p[5] - p[3], p[4] - p[2]) - Math.PI / 2);
  if (front) drawBowString(g, c);
  if (front && P.cast > 0 && I.wkind !== 'circle') { // 詠唱の魔法陣
    const mx = p[4] + 8, my = p[5] - 3;
    g.save(); g.translate(mx, my); g.scale(0.42, 1);
    glow(g, 0, 0, 14, c.ec, 0.4 * P.cast);
    g.strokeStyle = rgba(c.ec, 0.9 * P.cast); g.lineWidth = 1.4;
    g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.stroke();
    g.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * TAU * 2 / 5 - Math.PI / 2 + c.f * 0.3; g.lineTo(Math.cos(a) * 7, Math.sin(a) * 7); } g.stroke();
    g.restore();
  }
}

function drawLeg(g, c, front) {
  const I = c.I, D = I.D, Lg = D.legs || {}, P = c.P;
  const hx = c.hipX + (front ? 1 : -1) * I.H * 0.42, hy = c.hipY;
  const ft = (front ? P.ff : P.bf) || [0, 0];
  const fx = hx + ft[0] * I.leg;
  const fy = c.floating ? hy + (I.thigh + I.shin) * 0.93 - ft[1] * I.leg : -1.2 - ft[1] * I.leg;
  const p = ik(hx, hy, fx, fy, I.thigh, I.shin, 1);
  const dk = front ? 0 : -0.22;
  const lw = I.lw;
  const col = shade(Lg.col || I.col.out, dk), skin = shade(I.col.skin, dk);
  switch (Lg.kind) {
    case 'bare': limb(g, p, lw * 1.1, lw * 0.9, skin); break;
    case 'shorts': limb(g, p, lw * 1.05, lw * 0.9, Lg.under ? shade(Lg.under, dk) : skin); band(g, [p[0], p[1], p[0] + (p[2] - p[0]) * 0.55, p[1] + (p[3] - p[1]) * 0.55], lw * 1.35, col); break;
    case 'stripe':
      limb(g, p, lw * 1.0, lw * 0.85, col);
      g.save(); g.strokeStyle = shade(Lg.stripe || '#ffffff', dk); g.lineWidth = 1;
      for (let t = 0.15; t < 0.95; t += 0.2) { const x = p[2] + (p[4] - p[2]) * t, y = p[3] + (p[5] - p[3]) * t; g.beginPath(); g.moveTo(x - lw * 0.45, y); g.lineTo(x + lw * 0.45, y); g.stroke(); }
      g.restore();
      break;
    case 'wrap':
      limb(g, p, lw * 1.15, lw * 0.95, col);
      g.strokeStyle = shade(Lg.wrap || '#d8d0c0', dk); g.lineWidth = 0.7;
      for (let t = 0.3; t < 0.95; t += 0.13) { const x = p[2] + (p[4] - p[2]) * t, y = p[3] + (p[5] - p[3]) * t; g.beginPath(); g.moveTo(x - lw * 0.5, y - 0.5); g.lineTo(x + lw * 0.5, y + 0.5); g.stroke(); }
      break;
    default: limb(g, p, lw * (Lg.thick || 1.15), lw * 0.95, col);
  }
  if (Lg.boot) segPart(g, p, 1 - (Lg.bootH || 0.45), 1, lw * (Lg.bootW || 1.15), shade(Lg.boot, dk));
  if (Lg.cuff) segPart(g, p, 1 - (Lg.bootH || 0.45) - 0.02, 1 - (Lg.bootH || 0.45) + 0.12, lw * 1.45, shade(Lg.cuff, dk), 1);
  if (Lg.knee) ell(g, p[2] + 0.3, p[3], lw * 0.72, lw * 0.62, rad(g, shade(Lg.knee, dk), p[2], p[3], lw), 0.9);
  if (Lg.hook) Lg.hook(g, c, p, front);
  if (Lg.shoe !== 'none') shoe(g, p[4] - 0.4, p[5] + 1.2, lw * 0.42 * (Lg.shoeS || 1), shade(Lg.boot || '#4a3020', dk), Lg.shoe || 'boot', !front);
}

function drawNeck(g, c) {
  if (c.D.noNeck) return;
  const w = c.hr * 0.3 * (c.D.body.neckW || 1);
  band(g, [0.5, -c.T + 1, c.hx * 0.8, c.hy + c.hr * 0.6], w, shade(c.col.skin, -0.14), 1.2);
}

// ------------------------------------------------------------
// 全身
// ------------------------------------------------------------
/**
 * キャラクターを描く。g の原点が足元。
 * @param opts.mode 'chibi' | 'art'
 * @param opts.weaponId 装備中の武器ID（武器種が一致すれば見た目に反映）
 */
export function drawHero(g, def, anim = 'idle', frame = 0, opts = {}) {
  const art = opts.mode === 'art';
  const I = heroInfo(def, art);
  const D = I.D;
  const P = heroPose(I, anim, frame);
  const c = makeCtx(I, P, anim, frame, opts);
  g.save();
  g.scale(I.k, I.k);
  call(D.ground, g, c);
  up(g, c, () => {
    if (P.aura > 0) glow(g, 0, -c.T * 0.6, 26 + c.T, D.auraCol || c.ec, 0.45 * P.aura);
    call(D.back, g, c);
    if (P.wBehind) drawHeld(g, c, c.wid, c.fp[4], c.fp[5], P.wa);
    inHead(g, c, D.hairBack);
    drawArm(g, c, false);
    call(D.lowerBack, g, c);
  });
  if (!D.noLegs) { drawLeg(g, c, false); drawLeg(g, c, true); }
  up(g, c, () => {
    call(D.lowerFront, g, c);
    drawNeck(g, c);
    call(D.torso, g, c);
    inHead(g, c, (gg, cc) => { call(D.headBack, gg, cc); drawFace(gg, cc); call(D.hairFront, gg, cc); call(D.headwear, gg, cc); });
    call(D.preArm, g, c);
    drawArm(g, c, true);
    call(D.front, g, c);
  });
  call(D.fx, g, c);
  g.restore();
}

/** 戦闘用スプライトの大きさ（幅・高さ・足元から上端までの距離） */
export function heroBox(def) {
  const D = DESIGNS[def.id] || fallbackDesign(def);
  const k = D.body.k || 1, b = D.box || [96, 92, 78];
  return { w: b[0] * k, h: b[1] * k, ax: b[0] * k / 2, ay: b[2] * k };
}

// ------------------------------------------------------------
// UI 用画像（data URL キャッシュ）
//   mode: full（全身・決めポーズ）/ card（膝上）/ bust（顔まわり）
// ------------------------------------------------------------
const urlCache = new Map();
const bboxCache = new Map();
function measure(def, anim) {
  const k = def.id + anim;
  if (bboxCache.has(k)) return bboxCache.get(k);
  const W = 300, H = 320, ox = W / 2, oy = 250;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.translate(ox, oy);
  drawHero(g, def, anim, 0, { mode: 'art' });
  const d = g.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const bb = x1 > x0 ? { x0: x0 - ox, y0: y0 - oy, x1: x1 - ox, y1: y1 - oy } : { x0: -40, y0: -90, x1: 40, y1: 0 };
  bboxCache.set(k, bb);
  return bb;
}
export function heroArtURL(def, size = 128, mode = 'full', opts = {}) {
  const k = def.id + '_' + size + mode + (opts.silhouette ? 's' : '') + (opts.anim || '');
  if (urlCache.has(k)) return urlCache.get(k);
  const anim = opts.anim || (mode === 'bust' ? 'idle' : 'hero');
  const I = heroInfo(def, true);
  const bb = measure(def, anim);
  let scale, cx, cy;
  if (mode === 'bust') {
    const P = heroPose(I, anim, 0), c = makeCtx(I, P, anim, 0, {});
    const hx = (c.hx * Math.cos(c.lean) - c.hy * Math.sin(c.lean)) * I.k;
    const hy = (c.hipY + c.hx * Math.sin(c.lean) + c.hy * Math.cos(c.lean)) * I.k;
    const r = I.hr * I.k * (I.D.bustR || 7.6);
    scale = size / r; cx = hx - r * 0.04; cy = hy + r * (I.D.bustY === undefined ? 0.2 : I.D.bustY);
  } else if (mode === 'card') {
    const h = -bb.y0 * 0.78, w = bb.x1 - bb.x0;
    scale = Math.min(size / (h * 1.02), size / (w * 1.05)); cx = (bb.x0 + bb.x1) / 2; cy = bb.y0 + size / scale * 0.5 - 1;
  } else {
    const h = bb.y1 + 4 - bb.y0, w = bb.x1 - bb.x0;
    scale = Math.min(size * 0.94 / h, size * 0.94 / w); cx = (bb.x0 + bb.x1) / 2; cy = (bb.y0 + bb.y1 + 4) / 2;
  }
  // 人物だけを別キャンバスに描き、縁の発光を付けて合成する
  const fig = document.createElement('canvas'); fig.width = size; fig.height = size;
  const fg = fig.getContext('2d'); fg.lineJoin = 'round'; fg.lineCap = 'round';
  fg.translate(size / 2 - cx * scale, size / 2 - cy * scale); fg.scale(scale, scale);
  if (mode === 'full' && !opts.silhouette) { // 足元の領域（魔法陣）
    fg.save(); fg.scale(1, 0.3);
    const r = Math.max(22, (bb.x1 - bb.x0) * 0.42);
    glow(fg, 0, 0, r * 1.2, I.ec, 0.45);
    fg.strokeStyle = rgba(I.ec, 0.8); fg.lineWidth = 1.2; fg.beginPath(); fg.arc(0, 0, r, 0, TAU); fg.stroke(); fg.beginPath(); fg.arc(0, 0, r * 0.8, 0, TAU); fg.stroke();
    fg.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6 * 2; fg.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); } fg.stroke();
    fg.restore();
  }
  drawHero(fg, def, anim, 0, { mode: 'art' });
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const g = c.getContext('2d');
  if (opts.silhouette) {
    g.drawImage(fig, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#0c0a18'; g.fillRect(0, 0, size, size);
  } else {
    const aura = (I.def.look && I.def.look.aura) || (I.t >= 3 ? I.ec : null);
    if (aura) { const gr = g.createRadialGradient(size / 2, size * 0.45, 2, size / 2, size * 0.45, size * 0.6); gr.addColorStop(0, rgba(aura, 0.45)); gr.addColorStop(1, rgba(aura, 0)); g.fillStyle = gr; g.fillRect(0, 0, size, size); }
    g.save(); g.shadowColor = rgba(I.ec, 0.85); g.shadowBlur = Math.max(2, size / 40); g.drawImage(fig, 0, 0); g.restore();
    g.drawImage(fig, 0, 0);
  }
  const url = c.toDataURL();
  urlCache.set(k, url);
  return url;
}
export function clearHeroArtCache() { urlCache.clear(); }
export { OUT };
