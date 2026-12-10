// =============================================================
// キャラクターの手続き描画（戦闘スプライト・一覧アイコン・全身イラスト）
//   ・職業（14種）ごとに服装とシルエットを変える
//   ・レアリティが上がるほど装飾・金の縁取り・宝石・リボン・光輪が増える
//   ・属性色を宝石・武器の発光・魔法陣に使う
//   ・アニメーション：idle(4) walk(6) attack(3) dash(2) hurt(1) death(1)
//   原点は足元中央、右向き。高さ約 60 単位。
//   画像素材（assets/characters/…）がある場合は呼び出し側でそちらを優先する。
// =============================================================
import { shade, rgba } from '../core/util.js';
import { ELEMENTS } from '../data/elements.js';
import { tierOf } from '../data/rarity.js';
import { drawWeapon, ell, rr, poly, radial, OUT } from './weaponArt.js';

const TAU = Math.PI * 2;
export const HERO_ANIMS = { idle: 4, walk: 6, attack: 3, dash: 2, hurt: 1, death: 1 };

const ROBE = new Set(['mage', 'summoner', 'necro', 'divine', 'primordial', 'creator']);
const PLATE = new Set(['paladin', 'dragoon']);
const COAT = new Set(['magicSword', 'chrono']);
const HEAVY = new Set(['paladin', 'berserker', 'dragoon']);
const MELEE_SWING = new Set(['sword', 'greatsword', 'axe', 'hammer', 'scythe']);
const CAST = new Set(['staff', 'tome', 'circle']);

/** 描画用の情報をキャラ定義から作る（結果はキャッシュ） */
const infoCache = new Map();
export function heroInfo(def) {
  let I = infoCache.get(def.id);
  if (I) return I;
  const L = def.look, t = tierOf(def.rarity), el = ELEMENTS[def.element] || ELEMENTS.light;
  I = {
    id: def.id, L, cls: def.cls, t, ec: el.color, ec2: el.color2,
    gold: t >= 7 ? '#fff4c0' : '#ffd34f',
    trim: L.trim, out: L.outfit, skin: L.skin, hair: L.hair, eye: L.eye,
    cape: L.cape || (t >= 3 ? shade(L.outfit, -0.25) : null),
    weapon: L.weapon,
  };
  infoCache.set(def.id, I);
  return I;
}

// ------------------------------------------------------------
// ポーズ
// ------------------------------------------------------------
function basePose(I) {
  const P = { bob: 0, lean: 0, ff: [2.6, 0], bf: [-2.6, 0], fa: 0.3, fe: 0.35, ba: -0.25, be: 0.3, wa: 0.45, eye: 'open', mouth: 'smile', wind: 0, sway: 0, cast: 0, swing: 0 };
  switch (I.weapon) {
    case 'greatsword': case 'hammer': P.fa = 1.15; P.fe = -1.9; P.wa = -0.95; break;
    case 'spear': P.fa = 0.45; P.fe = -0.5; P.wa = 0.06; break;
    case 'staff': case 'scythe': P.fa = 0.5; P.fe = -0.45; P.wa = 0.05; break;
    case 'dagger': P.fa = 0.35; P.fe = 0.4; P.wa = 2.7; P.ba = -0.1; break;
    case 'bow': P.fa = 0.4; P.fe = 0.2; P.wa = 0.0; break;
    case 'tome': P.fa = 0.75; P.fe = -1.25; P.wa = 0; break;
    case 'circle': P.fa = 0.9; P.fe = -0.6; P.wa = 0; break;
    case 'fist': P.fa = 0.6; P.fe = -1.4; P.ba = 0.4; P.be = -1.3; break;
    default: break;
  }
  return P;
}

export function heroPose(I, anim, f) {
  const P = basePose(I);
  const w = I.weapon;
  if (anim === 'idle') {
    const s = Math.sin(f / 4 * TAU);
    P.bob = -0.6 - s * 0.6; P.sway = s; P.fa += s * 0.04; P.ba -= s * 0.05;
    if (f === 2) P.eye = 'blink';
  } else if (anim === 'walk' || anim === 'run') {
    const ph = f / 6 * TAU, s = Math.sin(ph), c = Math.cos(ph);
    P.ff = [s * 5.5, Math.max(0, c) * 2.8]; P.bf = [-s * 5.5, Math.max(0, -c) * 2.8];
    P.bob = -Math.abs(s) * 1.6; P.lean = 0.09; P.sway = s;
    P.ba = -0.15 + s * 0.6; P.be = 0.4;
    if (!['greatsword', 'hammer', 'tome', 'circle', 'fist'].includes(w)) P.fa += -s * 0.25;
    P.wind = 0.25;
  } else if (anim === 'attack') {
    P.mouth = 'open';
    if (MELEE_SWING.has(w)) {
      const k = [[-2.5, 0.2, -2.6, -0.1], [1.45, 0.1, 2.0, 0.18], [0.95, 0.25, 2.5, 0.12]][f];
      P.fa = k[0]; P.fe = k[1]; P.wa = k[2]; P.lean = k[3]; P.swing = f;
      P.ff = [4.5, 0]; P.bf = [-4, 0]; P.eye = 'fierce';
    } else if (w === 'spear') {
      const k = [[0.4, -1.4, 1.3, -0.08], [1.55, 0, 1.57, 0.2], [1.35, -0.2, 1.45, 0.12]][f];
      P.fa = k[0]; P.fe = k[1]; P.wa = k[2]; P.lean = k[3]; P.ff = [5, 0]; P.bf = [-4.5, 0]; P.eye = 'fierce';
    } else if (w === 'dagger') {
      const k = [[-1.8, 0.5, -2.2], [1.6, 0.1, 1.9], [1.1, 0.3, 2.4]][f];
      P.fa = k[0]; P.fe = k[1]; P.wa = k[2]; P.ba = [1.4, -0.6, 0.2][f]; P.lean = 0.15; P.ff = [5, 0]; P.bf = [-4.5, 1]; P.eye = 'fierce';
    } else if (w === 'bow') {
      P.fa = 1.55; P.fe = 0; P.wa = 0; P.ba = 1.45; P.be = [-1.9, -0.4, -1.2][f]; P.lean = -0.04; P.draw = f;
    } else if (CAST.has(w)) {
      P.fa = [1.7, 2.1, 1.9][f]; P.fe = -0.2; P.wa = w === 'staff' ? [0.9, 1.25, 1.1][f] : 0; P.cast = f === 1 ? 1 : 0.6; P.lean = 0.05;
      P.ba = 0.8; P.be = -0.6;
    } else if (w === 'fist') {
      P.fa = [0.4, 1.57, 1.3][f]; P.fe = [-1.6, 0, -0.3][f]; P.ba = [0.9, -0.4, 0.2][f]; P.lean = [0, 0.22, 0.12][f]; P.ff = [5, 0]; P.bf = [-5, 0]; P.eye = 'fierce';
    }
  } else if (anim === 'dash') {
    P.lean = 0.38; P.ff = [7, 1.5 * f]; P.bf = [-8, 2.5]; P.ba = -1.1; P.be = 0.3; P.fa = Math.min(P.fa, 0.2) - 0.6; P.wind = 1; P.bob = 1.5; P.eye = 'fierce';
    if (I.weapon === 'greatsword' || I.weapon === 'hammer') { P.fa = 0.8; P.fe = -1.6; }
  } else if (anim === 'hurt') {
    P.lean = -0.25; P.fa = 0.9; P.fe = 0.3; P.ba = 0.9; P.be = 0.3; P.eye = 'hurt'; P.mouth = 'open'; P.bob = 0.5; P.ff = [3, 1]; P.bf = [-4, 0];
  } else if (anim === 'death') {
    P.lean = -0.35; P.fa = 1.6; P.fe = 0.2; P.ba = 1.5; P.be = 0.2; P.eye = 'shut'; P.mouth = 'flat'; P.bob = 2; P.ff = [4, 0]; P.bf = [-4, 0];
  } else if (anim === 'hero') { // 全身イラスト用の決めポーズ
    if (MELEE_SWING.has(w) || w === 'dagger') { P.fa = 2.35; P.fe = 0.15; P.wa = 0.5; }
    else if (w === 'spear') { P.fa = 1.0; P.fe = -0.8; P.wa = 0.35; }
    else if (CAST.has(w)) { P.fa = 1.65; P.fe = -0.2; P.wa = w === 'staff' ? 0.35 : 0; P.cast = 0.8; }
    else if (w === 'bow') { P.fa = 1.45; P.fe = 0; P.ba = 1.35; P.be = -1.6; P.draw = 0; }
    else if (w === 'fist') { P.fa = 1.4; P.fe = -0.2; }
    P.ba = P.ba === -0.25 ? -0.55 : P.ba; P.ff = [4, 0]; P.bf = [-4.5, 0]; P.wind = 0.45; P.sway = 0.6;
  }
  return P;
}

// ------------------------------------------------------------
// 部位
// ------------------------------------------------------------
function limb(g, pts, w, col, outline = OUT) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.strokeStyle = outline; g.lineWidth = w + 1.8; g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.stroke();
}
function armPts(sx, sy, a, e, l1 = 6.8, l2 = 6.2) {
  const ex = sx + Math.sin(a) * l1, ey = sy + Math.cos(a) * l1;
  const hx = ex + Math.sin(a + e) * l2, hy = ey + Math.cos(a + e) * l2;
  return [sx, sy, ex, ey, hx, hy];
}
function sleeveCol(I) {
  if (I.cls === 'berserker') return I.skin;
  if (PLATE.has(I.cls)) return '#b8c2d8';
  return shade(I.out, -0.05);
}

function drawLeg(g, I, hx, hy, fx, lift, front) {
  const fy = -lift;
  const kx = (hx + fx) / 2 + 1.6, ky = (hy + fy) / 2 - 0.5;
  const pants = I.cls === 'berserker' ? '#4a3424' : PLATE.has(I.cls) ? '#8a94b0' : shade(I.out, front ? -0.38 : -0.48);
  limb(g, [hx, hy, kx, ky, fx, fy - 2.5], 4.6, pants);
  // ブーツ
  const boot = PLATE.has(I.cls) ? '#c8d0e4' : I.t >= 3 ? shade(I.trim, -0.45) : '#3a2a22';
  g.beginPath(); g.moveTo(fx - 2.8, fy - 5.5); g.lineTo(fx + 2.4, fy - 5.5); g.lineTo(fx + 2.6, fy - 2.2); g.quadraticCurveTo(fx + 6, fy - 2, fx + 5.6, fy + 0.4); g.lineTo(fx - 3, fy + 0.4); g.closePath();
  g.fillStyle = front ? boot : shade(boot, -0.2); g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.9; g.stroke();
  if (I.t >= 2) { g.fillStyle = I.t >= 3 ? I.gold : I.trim; g.fillRect(fx - 2.8, fy - 5.6, 5.3, 1.2); }
  if (PLATE.has(I.cls)) ell(g, kx, ky, 2.4, 2.2, '#dfe6f4', OUT, 0.7);
}

function drawWings(g, I, P, six) {
  const n = six ? 3 : 1;
  const col = I.L.acc === 'wings' || I.L.acc === 'wings6' ? (I.t >= 7 ? '#ffffff' : (I.L.cape && I.L.cape !== '#fff8e8' ? '#fffaf0' : '#ffffff')) : '#ffffff';
  const flap = Math.sin(P.sway * 1.2) * 0.06 + P.wind * 0.12;
  for (let k = n - 1; k >= 0; k--) {
    const sc = 1 - k * 0.16, yo = -16 + k * 7, rot = -0.2 + k * 0.38 + flap;
    for (const side of [-1, 1]) {
      g.save(); g.translate(side < 0 ? -3 : 1, yo); g.rotate(side < 0 ? rot : -rot * 0.4); g.scale(side < 0 ? sc : -sc * 0.55, sc);
      // 羽根を重ねる
      for (let i = 4; i >= 0; i--) {
        const len = 22 + i * 5, a = -0.35 + i * 0.28;
        g.save(); g.rotate(-a);
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-len * 0.55, -5, -len, -1); g.quadraticCurveTo(-len * 0.55, 4, 0, 3); g.closePath();
        g.fillStyle = i % 2 ? shade(col, -0.06) : col; g.fill();
        g.strokeStyle = rgba(I.t >= 5 ? I.ec : '#c8d0e0', 0.7); g.lineWidth = 0.6; g.stroke();
        g.restore();
      }
      if (I.t >= 5) { g.strokeStyle = rgba(I.gold, 0.9); g.lineWidth = 0.9; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-14, -10, -26, -6); g.stroke(); }
      g.restore();
    }
  }
}

function drawCape(g, I, P) {
  if (!I.cape) return;
  const wv = P.sway * 1.2, wind = P.wind;
  const bx = -15 - wind * 10 + wv, by = 13 - wind * 7;
  const dragon = I.cls === 'dragoon';
  g.beginPath(); g.moveTo(-6.5, -16); g.quadraticCurveTo(-13 - wind * 4, -4, bx, by);
  if (dragon) { g.lineTo(bx + 4, by - 4); g.lineTo(bx + 7, by + 1); g.lineTo(bx + 11, by - 3); g.lineTo(bx + 14, by + 1); }
  else g.quadraticCurveTo(bx + 9, by + 2 + wv * 0.5, 4, 12 - wind * 2);
  g.lineTo(6.5, -15); g.closePath();
  const gr = g.createLinearGradient(-14, -16, 4, 12); gr.addColorStop(0, shade(I.cape, 0.15)); gr.addColorStop(1, shade(I.cape, -0.3));
  g.fillStyle = gr; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke();
  if (I.t >= 3) { // 金の縁と裏地
    g.strokeStyle = I.gold; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-13 - wind * 4, -4 + 4); g.quadraticCurveTo(-12, 4, bx + 1, by - 1); g.stroke();
    if (I.t >= 4) { g.fillStyle = rgba(I.ec, 0.35); g.beginPath(); g.moveTo(-6, -15); g.quadraticCurveTo(-10, -4, bx + 4, by - 2); g.lineTo(-2, 2); g.closePath(); g.fill(); }
  }
}

function drawBackHair(g, I, P, hx, hy) {
  const hs = I.L.hairStyle, col = shade(I.hair, -0.18), wind = P.wind, sw = P.sway;
  g.fillStyle = col; g.strokeStyle = OUT; g.lineWidth = 0.9;
  if (hs === 'long') {
    g.beginPath(); g.moveTo(hx - 11, hy - 6); g.quadraticCurveTo(hx - 17 - wind * 6, hy + 10, hx - 14 - wind * 10 + sw, hy + 27 - wind * 5);
    g.lineTo(hx - 9 - wind * 8 + sw, hy + 24 - wind * 4); g.lineTo(hx - 6 - wind * 6, hy + 28 - wind * 4); g.quadraticCurveTo(hx - 3, hy + 12, hx + 4, hy + 4); g.lineTo(hx + 8, hy - 6); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = rgba(shade(I.hair, 0.3), 0.6); g.lineWidth = 0.8; g.beginPath(); g.moveTo(hx - 10, hy); g.quadraticCurveTo(hx - 13, hy + 12, hx - 11 - wind * 8, hy + 22); g.stroke();
  } else if (hs === 'twin') {
    for (const [ox, s] of [[-12, 1], [9, 0.8]]) {
      g.beginPath(); g.moveTo(hx + ox, hy - 5); g.quadraticCurveTo(hx + ox - 7 - wind * 6, hy + 6, hx + ox - 3 - wind * 9 + sw, hy + 19 * s);
      g.quadraticCurveTo(hx + ox + 1 - wind * 4, hy + 8, hx + ox + 3, hy - 3); g.closePath(); g.fill(); g.stroke();
      ell(g, hx + ox + 1, hy - 5, 2.2, 2, I.trim, OUT, 0.6);
    }
  } else if (hs === 'pony') {
    g.beginPath(); g.moveTo(hx - 8, hy - 10); g.quadraticCurveTo(hx - 22 - wind * 6, hy - 8, hx - 20 - wind * 10 + sw, hy + 12 - wind * 6);
    g.quadraticCurveTo(hx - 15 - wind * 4, hy, hx - 6, hy - 4); g.closePath(); g.fill(); g.stroke();
    ell(g, hx - 9, hy - 8, 2, 2, I.trim, OUT, 0.6);
  } else if (hs !== 'hood' && hs !== 'helm') {
    ell(g, hx - 2, hy + 1, 12.5, 12, col, OUT, 0.9);
  }
}

function drawScarf(g, I, P) {
  const c = I.trim, wind = 0.4 + P.wind, sw = P.sway;
  g.beginPath(); g.moveTo(-3, -17); g.quadraticCurveTo(-12 - wind * 6, -16 + sw, -22 - wind * 6, -10 + sw * 2); g.lineTo(-20 - wind * 6, -6 + sw * 2); g.quadraticCurveTo(-11 - wind * 4, -12, -2, -13); g.closePath();
  g.fillStyle = c; g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.8; g.stroke();
}
function drawQuiver(g, I) {
  g.save(); g.translate(-6, -10); g.rotate(-0.5);
  rr(g, -2.6, -12, 5.2, 14, 1.6, '#6b4a2a', OUT, 0.8);
  g.fillStyle = I.trim; g.fillRect(-2.6, -9, 5.2, 1.2);
  for (let i = 0; i < 3; i++) { g.strokeStyle = '#d8c8a8'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-1.5 + i * 1.5, -12); g.lineTo(-1.5 + i * 1.5, -16); g.stroke(); poly(g, [-2.3 + i * 1.5, -16, -1.5 + i * 1.5, -19, -0.7 + i * 1.5, -16], I.t >= 2 ? I.ec : '#e0e0e0'); }
  g.restore();
}
function drawClockRing(g, I, P, hy) {
  g.save(); g.translate(-2, hy + 4); g.rotate(P.sway * 0.05);
  g.strokeStyle = rgba(I.gold, 0.85); g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.stroke();
  g.strokeStyle = rgba(I.ec, 0.6); g.lineWidth = 0.8; g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.stroke();
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.strokeStyle = rgba(I.gold, 0.9); g.lineWidth = i % 3 ? 0.8 : 1.6; g.beginPath(); g.moveTo(Math.cos(a) * 18.5, Math.sin(a) * 18.5); g.lineTo(Math.cos(a) * 21, Math.sin(a) * 21); g.stroke(); }
  g.strokeStyle = rgba(I.gold, 0.8); g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(-9, -10); g.moveTo(0, 0); g.lineTo(13, -4); g.stroke();
  g.restore();
}
function drawBigHalo(g, I, hy, dark) {
  g.save(); g.translate(-1, hy + 3);
  const c = dark ? '#ff1f3d' : I.gold;
  const gr = g.createRadialGradient(0, 0, 14, 0, 0, 30); gr.addColorStop(0, rgba(c, 0)); gr.addColorStop(0.7, rgba(c, 0.25)); gr.addColorStop(1, rgba(c, 0));
  g.fillStyle = gr; g.fillRect(-30, -30, 60, 60);
  g.strokeStyle = rgba(c, 0.9); g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 22, 0, TAU); g.stroke();
  for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r2 = i % 2 ? 26 : 29; poly(g, [Math.cos(a - 0.06) * 22, Math.sin(a - 0.06) * 22, Math.cos(a) * r2, Math.sin(a) * r2, Math.cos(a + 0.06) * 22, Math.sin(a + 0.06) * 22], rgba(c, 0.85)); }
  g.restore();
}
function drawRibbons(g, I, P) {
  const wind = 0.4 + P.wind, sw = P.sway;
  for (const [y0, len] of [[-3, 1], [-1, 0.8]]) {
    g.beginPath(); g.moveTo(-5, y0);
    g.bezierCurveTo(-12 - wind * 5, y0 + 4 + sw, -16 - wind * 8, y0 + 10 * len - sw, -24 * len - wind * 8, y0 + 14 * len + sw);
    g.strokeStyle = rgba(I.ec, 0.9); g.lineWidth = 1.8; g.stroke();
    g.strokeStyle = rgba('#ffffff', 0.6); g.lineWidth = 0.6; g.stroke();
  }
}

// ---- 胴体（職業別） ----
function drawLower(g, I, P) {
  const c = I.cls, out = I.out, ff = P.ff[0] * 0.35;
  if (ROBE.has(c)) {
    const hem = 13.6, w = c === 'necro' ? 12.5 : 12;
    g.beginPath(); g.moveTo(-6.8, -2.5); g.lineTo(6.8, -2.5); g.quadraticCurveTo(9, 6, w + ff, hem);
    if (c === 'necro') { for (let i = 0; i <= 8; i++) g.lineTo(w + ff - i * (w * 2) / 8, hem - (i % 2) * 3.2); }
    else g.quadraticCurveTo(ff, hem + 1.6, -w + ff * 0.5, hem);
    g.quadraticCurveTo(-9, 6, -6.8, -2.5); g.closePath();
    const gr = g.createLinearGradient(-12, 0, 12, 0); gr.addColorStop(0, shade(out, -0.3)); gr.addColorStop(0.55, out); gr.addColorStop(1, shade(out, 0.1));
    g.fillStyle = gr; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke();
    g.strokeStyle = rgba(I.t >= 3 ? I.gold : I.trim, 0.95); g.lineWidth = I.t >= 3 ? 1.6 : 1.1;
    g.beginPath(); g.moveTo(-w + 1 + ff * 0.5, hem - 1.4); g.quadraticCurveTo(ff, hem + 0.2, w - 1 + ff, hem - 1.4); g.stroke();
    g.beginPath(); g.moveTo(1.5, -2); g.quadraticCurveTo(2.5 + ff * 0.4, 6, 2 + ff, hem); g.stroke();
    if (I.t >= 6) { g.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 7; i++) { const x = -8 + ((i * 37) % 16) + ff * 0.4, y = 1 + ((i * 23) % 11); g.fillRect(x, y, 0.9, 0.9); } }
  } else if (PLATE.has(c)) {
    for (const [x0, x1] of [[-7.5, -0.5], [0.5, 7.5]]) { g.beginPath(); g.moveTo(x0, -2); g.lineTo(x1, -2); g.lineTo(x1 + (x1 > 0 ? 1.2 : 0), 6); g.lineTo(x0 - (x0 < 0 ? 1.2 : 0), 6); g.closePath(); g.fillStyle = '#c8d0e4'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.9; g.stroke(); }
    g.fillStyle = I.trim; g.fillRect(-8.5, 4.6, 17, 1.4);
    g.fillStyle = shade(out, -0.1); g.beginPath(); g.moveTo(-2.5, -2); g.lineTo(2.5, -2); g.lineTo(1.5, 9); g.lineTo(-1.5, 9); g.closePath(); g.fill();
  } else if (c === 'berserker') {
    g.beginPath(); g.moveTo(-7.5, -2); g.lineTo(7.5, -2); g.lineTo(8.5, 5); g.lineTo(5, 3.5); g.lineTo(3, 6.5); g.lineTo(0, 4); g.lineTo(-3, 6.5); g.lineTo(-5.5, 3.5); g.lineTo(-8.5, 5); g.closePath();
    g.fillStyle = '#8a6a4a'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.9; g.stroke();
  } else if (COAT.has(c)) {
    g.beginPath(); g.moveTo(-6.5, -2.5); g.lineTo(-2, -2.5); g.quadraticCurveTo(-6 - P.wind * 3, 7, -11 - P.wind * 6 + P.sway, 12 - P.wind * 2); g.quadraticCurveTo(-11, 4, -8, -2); g.closePath();
    g.fillStyle = shade(out, -0.15); g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.9; g.stroke();
    g.beginPath(); g.moveTo(6.5, -2.5); g.lineTo(2, -2.5); g.quadraticCurveTo(4, 5, 5 + ff, 10); g.quadraticCurveTo(9, 4, 7.5, -2); g.closePath();
    g.fillStyle = out; g.fill(); g.stroke();
    if (I.t >= 2) { g.strokeStyle = I.t >= 3 ? I.gold : I.trim; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-10 - P.wind * 6, 11); g.lineTo(-7, 0); g.stroke(); }
  } else if (c === 'assassin') {
    g.fillStyle = shade(out, -0.1); g.beginPath(); g.moveTo(-7, -2); g.lineTo(7, -2); g.lineTo(6, 2); g.lineTo(-6, 2); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-6, -1); g.quadraticCurveTo(-10 - P.wind * 4, 5, -9 - P.wind * 6, 9); g.lineTo(-6, 4); g.closePath(); g.fillStyle = I.trim; g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.7; g.stroke();
  } else { // 剣士・弓使い：チュニックの裾
    g.beginPath(); g.moveTo(-7, -2.5); g.lineTo(7, -2.5); g.lineTo(9 + ff * 0.5, 5); g.quadraticCurveTo(0, 6.6, -9, 5); g.closePath();
    const gr = g.createLinearGradient(-9, 0, 9, 0); gr.addColorStop(0, shade(out, -0.25)); gr.addColorStop(1, shade(out, 0.08));
    g.fillStyle = gr; g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.9; g.stroke();
    if (I.t >= 1) { g.strokeStyle = I.t >= 3 ? I.gold : I.trim; g.lineWidth = 1; g.beginPath(); g.moveTo(-8.4, 4.2); g.quadraticCurveTo(0, 5.6, 8.6 + ff * 0.5, 4.2); g.stroke(); }
  }
}

function drawTorso(g, I, P) {
  const c = I.cls, out = I.out, bulky = HEAVY.has(c) ? 1.2 : 0;
  // 基本の胴
  g.beginPath(); g.moveTo(-7.5 - bulky, -16.5); g.lineTo(7 + bulky, -16.5); g.lineTo(6, -3); g.lineTo(7.2, 0.5); g.lineTo(-7.2, 0.5); g.lineTo(-6.5, -3); g.closePath();
  const body = c === 'berserker' ? I.skin : PLATE.has(c) ? '#c8d0e4' : out;
  const gr = g.createLinearGradient(-8, 0, 8, 0); gr.addColorStop(0, shade(body, -0.28)); gr.addColorStop(0.6, body); gr.addColorStop(1, shade(body, 0.12));
  g.fillStyle = gr; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.1; g.stroke();
  const tc = I.t >= 3 ? I.gold : I.trim;
  if (c === 'berserker') {
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, -13); g.lineTo(0, -5); g.moveTo(-4, -9); g.quadraticCurveTo(-1, -8, 0, -9); g.moveTo(4, -9); g.quadraticCurveTo(1, -8, 0, -9); g.stroke();
    g.strokeStyle = '#5a3a22'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-7, -15); g.lineTo(6, -2); g.stroke();
    if (I.t >= 2) { g.strokeStyle = I.trim; g.lineWidth = 0.9; g.stroke(); }
  } else if (PLATE.has(c)) {
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.moveTo(-1, -15.5); g.lineTo(5.5, -15.5); g.lineTo(4.5, -6); g.lineTo(0, -4); g.closePath(); g.fill();
    g.fillStyle = shade(out, 0); g.beginPath(); g.moveTo(-3, -16); g.lineTo(3, -16); g.lineTo(2, -2); g.lineTo(-2, -2); g.closePath(); g.fill();
    if (c === 'paladin') { g.fillStyle = tc; g.fillRect(-0.8, -13, 1.6, 7); g.fillRect(-3, -11, 6, 1.6); }
    else { g.strokeStyle = rgba(shade(out, -0.3), 0.8); g.lineWidth = 0.7; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-2 + i * 3, -9, 1.6, 0, Math.PI); g.stroke(); } }
  } else if (ROBE.has(c)) {
    g.strokeStyle = tc; g.lineWidth = 1.1; g.beginPath(); g.moveTo(1.5, -16); g.lineTo(1.5, 0); g.stroke();
    g.beginPath(); g.moveTo(-5, -16.5); g.lineTo(1.5, -10); g.lineTo(7, -16.5); g.stroke();
    if (c === 'necro') { ell(g, 1.5, -3, 2, 1.8, '#e8e0d0', OUT, 0.5); }
  } else if (COAT.has(c)) {
    g.fillStyle = shade(out, -0.3); g.beginPath(); g.moveTo(-1, -16); g.lineTo(4, -16); g.lineTo(3, -1); g.lineTo(0, -1); g.closePath(); g.fill();
    g.strokeStyle = tc; g.lineWidth = 1; g.beginPath(); g.moveTo(-1, -16); g.lineTo(0, -1); g.moveTo(4, -16); g.lineTo(3, -1); g.stroke();
    if (c === 'magicSword') { g.strokeStyle = rgba(I.ec, 0.9); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-5, -13); g.lineTo(-3, -9); g.lineTo(-5, -5); g.stroke(); }
    else { g.strokeStyle = I.gold; g.lineWidth = 0.7; g.beginPath(); g.arc(-3.5, -8, 2, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(-1.5, -8); g.quadraticCurveTo(0, -4, 2, -5); g.stroke(); }
  } else if (c === 'assassin') {
    g.strokeStyle = '#2a1a1a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-6.5, -15); g.lineTo(5.5, -3); g.moveTo(6, -15); g.lineTo(-5.5, -3); g.stroke();
    g.strokeStyle = tc; g.lineWidth = 0.7; g.stroke();
  } else { // チュニック
    g.strokeStyle = tc; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-3, -16.5); g.lineTo(1, -11); g.lineTo(5, -16.5); g.stroke();
    if (c === 'archer') { g.strokeStyle = '#5a3a22'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(6, -16); g.lineTo(-6, -2); g.stroke(); }
  }
  // ベルト
  if (c !== 'berserker' || I.t >= 1) {
    g.fillStyle = c === 'berserker' ? '#5a3a22' : shade(out, -0.5); g.fillRect(-7.4, -3.4, 14.8, 2.6);
    if (I.t >= 1) { g.fillStyle = tc; g.fillRect(-7.4, -3.4, 14.8, 0.6); }
    if (I.t >= 2) poly(g, [1.5, -4.6, 3.6, -2.1, 1.5, 0.4, -0.6, -2.1], radial(g, 1.5, -2, 2.4, '#ffffff', I.ec), OUT, 0.6);
    else rr(g, 0, -3.8, 3, 3.2, 0.6, I.trim, OUT, 0.5);
  }
  // 胸の紋章（SSR 以上）
  if (I.t >= 3 && !PLATE.has(c) && c !== 'berserker') {
    poly(g, [2.5, -14.5, 4.2, -12.5, 2.5, -10.5, 0.8, -12.5], radial(g, 2.5, -12.5, 2, '#ffffff', I.ec), OUT, 0.5);
  }
  // 襟・肩
  if (c === 'mage' || c === 'divine' || c === 'creator' || c === 'primordial') {
    g.beginPath(); g.moveTo(-7, -16.5); g.quadraticCurveTo(-8, -21, -5, -22); g.lineTo(-3, -17); g.closePath(); g.fillStyle = shade(out, -0.15); g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.8; g.stroke();
    if (I.t >= 3) { g.strokeStyle = I.gold; g.lineWidth = 0.9; g.stroke(); }
  }
  if (c === 'necro') { for (let i = 0; i < 4; i++) ell(g, -5 + i * 3.4, -16.5, 1.5, 1.3, '#e8e0d0', OUT, 0.5); }
}

function drawShoulders(g, I) {
  const c = I.cls;
  const pad = (x, big, spike) => {
    g.beginPath(); g.ellipse(x, -15.5, big ? 5.2 : 4, big ? 3.6 : 2.8, x < 0 ? 0.2 : -0.2, Math.PI, 0);
    g.closePath();
    g.fillStyle = radial(g, x, -17, 5, '#ffffff', PLATE.has(c) || c === 'swordsman' || c === 'magicSword' ? '#9aa4c0' : shade(I.out, -0.1)); g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.9; g.stroke();
    if (I.t >= 2) { g.strokeStyle = I.t >= 3 ? I.gold : I.trim; g.lineWidth = 1; g.beginPath(); g.ellipse(x, -15.5, big ? 4.6 : 3.4, big ? 2.9 : 2.2, x < 0 ? 0.2 : -0.2, Math.PI, 0); g.stroke(); }
    if (spike) { poly(g, [x - 2, -18.5, x - 0.5 + (x < 0 ? -3 : 3), -24, x + 1.5, -18.5], '#dfe6f4', OUT, 0.7); }
    if (I.t >= 4) ell(g, x, -16.5, 1.2, 1.2, I.ec);
  };
  if (c === 'paladin') { pad(-7.5, true); pad(7.2, true); }
  else if (c === 'dragoon') { pad(-7.5, true, true); pad(7.2, true, true); }
  else if (c === 'swordsman' || c === 'magicSword') pad(7, false);
  else if (c === 'berserker') { // 毛皮
    g.beginPath(); for (let i = 0; i <= 10; i++) { const a = Math.PI + i * Math.PI / 10, r = i % 2 ? 9 : 11; g.lineTo(Math.cos(a) * r * 1.05, -15 + Math.sin(a) * r * 0.45); } g.closePath();
    g.fillStyle = I.t >= 3 ? '#e8e0d0' : '#7a5a3a'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.8; g.stroke();
  }
}

// ---- 頭 ----
function drawEye(g, x, y, s, col, mode) {
  if (mode === 'shut' || mode === 'blink') { g.strokeStyle = '#2a1a1a'; g.lineWidth = 1; g.beginPath(); g.arc(x, y - 0.5, 2.2 * s, 0.2, Math.PI - 0.2); g.stroke(); return; }
  if (mode === 'hurt') { g.strokeStyle = '#2a1a1a'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x - 2 * s, y - 2); g.lineTo(x + 1.6 * s, y); g.lineTo(x - 2 * s, y + 2); g.stroke(); return; }
  ell(g, x, y, 2.5 * s, 3.3, '#ffffff');
  const gr = g.createLinearGradient(x, y - 3, x, y + 3); gr.addColorStop(0, shade(col, -0.5)); gr.addColorStop(1, shade(col, 0.35));
  ell(g, x + 0.3 * s, y + 0.25, 2.05 * s, 3, gr);
  ell(g, x + 0.4 * s, y + 0.5, 1 * s, 1.5, shade(col, -0.65));
  ell(g, x - 0.5 * s, y - 1.2, 0.85 * s, 0.95, '#ffffff');
  ell(g, x + 0.9 * s, y + 1.4, 0.4 * s, 0.4, 'rgba(255,255,255,0.85)');
  g.strokeStyle = '#2a1414'; g.lineWidth = 1.2; g.beginPath();
  if (mode === 'fierce') { g.moveTo(x - 2.8 * s, y - 3.4); g.lineTo(x + 2.6 * s, y - 2.2); }
  else { g.moveTo(x - 2.8 * s, y - 2.4); g.quadraticCurveTo(x, y - 3.9, x + 2.7 * s, y - 2.6); }
  g.stroke();
}

function drawHead(g, I, P, hx, hy) {
  const L = I.L, hs = L.hairStyle, acc = L.acc, hair = I.hair;
  // 後頭部の装飾（耳・角は髪の後ろ）
  if (acc === 'horns') {
    for (const [x, s] of [[-7, -1], [5, 1]]) {
      g.beginPath(); g.moveTo(hx + x, hy - 9); g.quadraticCurveTo(hx + x + s * 7, hy - 15, hx + x + s * 3, hy - 22); g.quadraticCurveTo(hx + x + s * 2, hy - 15, hx + x - s * 2, hy - 10); g.closePath();
      const gr = g.createLinearGradient(hx + x, hy - 9, hx + x, hy - 22); gr.addColorStop(0, '#2a2030'); gr.addColorStop(1, I.t >= 4 ? I.ec : '#8a8090');
      g.fillStyle = gr; g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.8; g.stroke();
    }
  }
  if (acc === 'ears' && I.cls === 'assassin') {
    for (const x of [-8, 3]) { poly(g, [hx + x - 3, hy - 9, hx + x, hy - 19, hx + x + 4, hy - 10], hair, OUT, 0.9); poly(g, [hx + x - 1.5, hy - 10, hx + x, hy - 16, hx + x + 2.2, hy - 10.5], '#ffb3c8'); }
  }
  // 顔
  const skinG = radial(g, hx + 2, hy - 2, 13, shade(I.skin, 0.12), shade(I.skin, -0.04));
  ell(g, hx, hy, 12.4, 11.8, skinG, OUT, 1.2);
  if (acc === 'ears' && I.cls !== 'assassin') poly(g, [hx - 10, hy + 1, hx - 19, hy - 5, hx - 9, hy - 3], I.skin, OUT, 0.8);
  else ell(g, hx - 9.5, hy + 1.5, 2, 2.6, shade(I.skin, -0.05), OUT, 0.7);
  // 目・口
  if (hs !== 'hood') {
    drawEye(g, hx + 3.2, hy + 1.6, 1, I.eye, P.eye);
    drawEye(g, hx + 9.2, hy + 1.6, 0.82, I.eye, P.eye);
    if (P.mouth === 'open') ell(g, hx + 6.4, hy + 7.4, 1.3, 1.1, '#7a2a2a');
    else { g.strokeStyle = 'rgba(90,40,40,0.75)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(hx + 5.4, hy + 7.2); g.quadraticCurveTo(hx + 6.4, hy + (P.mouth === 'flat' ? 7.2 : 8), hx + 7.4, hy + 7.1); g.stroke(); }
    ell(g, hx + 1.2, hy + 5.4, 1.8, 1, 'rgba(255,110,120,0.3)'); ell(g, hx + 10.4, hy + 5.4, 1.3, 0.8, 'rgba(255,110,120,0.3)');
  }
  if (acc === 'mask') {
    g.beginPath(); g.moveTo(hx - 2, hy + 3.5); g.lineTo(hx + 12.5, hy + 3); g.quadraticCurveTo(hx + 12, hy + 10, hx + 4, hy + 11); g.quadraticCurveTo(hx - 2, hy + 10, hx - 2, hy + 3.5); g.closePath();
    g.fillStyle = '#1e2428'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.8; g.stroke();
    g.strokeStyle = I.trim; g.lineWidth = 0.7; g.beginPath(); g.moveTo(hx - 1, hy + 4.2); g.lineTo(hx + 12, hy + 3.8); g.stroke();
  }
  // 前髪・髪型
  const hairG = g.createLinearGradient(hx, hy - 14, hx, hy + 4); hairG.addColorStop(0, shade(hair, 0.18)); hairG.addColorStop(1, shade(hair, -0.12));
  g.fillStyle = hairG; g.strokeStyle = OUT; g.lineWidth = 1;
  if (hs === 'hood') {
    const hc = I.cape || I.out;
    g.beginPath(); g.moveTo(hx - 14, hy + 8); g.quadraticCurveTo(hx - 16, hy - 14, hx, hy - 15); g.quadraticCurveTo(hx + 15, hy - 14, hx + 14, hy + 2); g.lineTo(hx + 11, hy + 1);
    g.quadraticCurveTo(hx + 8, hy - 8, hx - 1, hy - 7); g.quadraticCurveTo(hx - 5, hy + 1, hx - 4, hy + 9); g.closePath();
    g.fillStyle = hc; g.fill(); g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.moveTo(hx + 11, hy + 1); g.quadraticCurveTo(hx + 8, hy - 7, hx - 1, hy - 6); g.quadraticCurveTo(hx + 4, hy - 3, hx + 11, hy + 1); g.fill();
    drawEye(g, hx + 3.6, hy + 2.2, 0.95, I.ec, P.eye === 'open' ? 'fierce' : P.eye); drawEye(g, hx + 9.2, hy + 2.2, 0.78, I.ec, P.eye === 'open' ? 'fierce' : P.eye);
    g.strokeStyle = 'rgba(90,40,40,0.7)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(hx + 5.6, hy + 7.6); g.lineTo(hx + 7.6, hy + 7.4); g.stroke();
    if (I.t >= 3) { g.strokeStyle = I.gold; g.lineWidth = 0.9; g.beginPath(); g.moveTo(hx + 11, hy + 1); g.quadraticCurveTo(hx + 8, hy - 8, hx - 1, hy - 7); g.stroke(); }
  } else if (hs === 'helm') {
    g.beginPath(); g.moveTo(hx - 13, hy + 6); g.quadraticCurveTo(hx - 15, hy - 14, hx, hy - 14.5); g.quadraticCurveTo(hx + 14, hy - 14, hx + 13.5, hy - 2); g.lineTo(hx + 12, hy - 2);
    g.lineTo(hx + 12, hy - 3.5); g.lineTo(hx - 0.5, hy - 3.5); g.lineTo(hx - 1, hy + 6); g.closePath();
    g.fillStyle = radial(g, hx - 2, hy - 10, 16, '#ffffff', '#8a94b4'); g.fill(); g.stroke();
    g.fillStyle = I.trim; g.fillRect(hx - 13, hy - 5.5, 26, 1.8);
    // 竜の角飾り
    poly(g, [hx - 6, hy - 12, hx - 14, hy - 22, hx - 3, hy - 14], I.t >= 3 ? I.gold : '#dfe6f4', OUT, 0.8);
    poly(g, [hx + 2, hy - 14, hx + 2, hy - 24, hx + 6, hy - 13], I.t >= 3 ? I.gold : '#dfe6f4', OUT, 0.8);
    g.fillStyle = hair; g.beginPath(); g.moveTo(hx - 12, hy - 8); g.quadraticCurveTo(hx - 20 - P.wind * 4, hy - 6, hx - 22 - P.wind * 6, hy + 2); g.quadraticCurveTo(hx - 16, hy - 4, hx - 12, hy - 4); g.fill();
  } else {
    g.beginPath();
    g.arc(hx, hy - 1, 13.2, Math.PI * 1.02, Math.PI * 1.98);
    if (hs === 'spiky') {
      g.lineTo(hx + 14, hy - 1); g.lineTo(hx + 10, hy - 4); g.lineTo(hx + 9, hy + 2); g.lineTo(hx + 6, hy - 4); g.lineTo(hx + 3, hy + 1); g.lineTo(hx, hy - 5); g.lineTo(hx - 3, hy - 1); g.lineTo(hx - 6, hy - 5); g.lineTo(hx - 9, hy + 3); g.lineTo(hx - 13.5, hy + 4);
    } else if (hs === 'bob') {
      g.quadraticCurveTo(hx + 16, hy + 6, hx + 12.5, hy + 9); g.lineTo(hx + 11, hy - 1); g.quadraticCurveTo(hx + 6, hy - 6, hx + 1, hy - 2); g.quadraticCurveTo(hx - 3, hy - 6, hx - 8, hy - 2); g.lineTo(hx - 12, hy + 9); g.quadraticCurveTo(hx - 16, hy + 4, hx - 13.2, hy - 1);
    } else if (hs === 'long' || hs === 'twin') {
      g.quadraticCurveTo(hx + 15, hy + 6, hx + 13, hy + 12); g.lineTo(hx + 11.5, hy); g.quadraticCurveTo(hx + 8, hy - 5, hx + 4, hy - 1); g.quadraticCurveTo(hx + 1, hy - 6, hx - 3, hy - 2); g.quadraticCurveTo(hx - 6, hy - 5, hx - 9, hy); g.lineTo(hx - 13, hy + 6);
    } else { // short / pony
      g.lineTo(hx + 13.5, hy + 2); g.quadraticCurveTo(hx + 9, hy - 6, hx + 4, hy - 1); g.quadraticCurveTo(hx, hy - 7, hx - 4, hy - 2); g.quadraticCurveTo(hx - 8, hy - 4, hx - 10, hy + 2); g.lineTo(hx - 13.2, hy + 3);
    }
    g.closePath(); g.fill(); g.stroke();
    if (hs === 'spiky') { g.beginPath(); g.moveTo(hx - 9, hy - 11); g.lineTo(hx - 6, hy - 19); g.lineTo(hx - 2, hy - 13); g.lineTo(hx + 3, hy - 19); g.lineTo(hx + 6, hy - 12); g.lineTo(hx + 11, hy - 15); g.lineTo(hx + 10, hy - 8); g.closePath(); g.fill(); g.stroke(); }
    // 天使の輪（ツヤ）
    g.strokeStyle = rgba(shade(hair, 0.55), 0.7); g.lineWidth = 1.4; g.beginPath(); g.arc(hx - 1, hy - 1, 10, Math.PI * 1.15, Math.PI * 1.55); g.stroke();
  }
  // 頭の装飾
  const gold = I.gold;
  switch (acc) {
    case 'hat': {
      g.beginPath(); g.ellipse(hx - 1, hy - 9, 18, 4.2, -0.08, 0, TAU); g.fillStyle = '#2e1a4a'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke();
      g.beginPath(); g.moveTo(hx - 10, hy - 10); g.quadraticCurveTo(hx - 6, hy - 22, hx - 2, hy - 30); g.quadraticCurveTo(hx - 12, hy - 28, hx - 18, hy - 33); g.quadraticCurveTo(hx - 6, hy - 22, hx + 9, hy - 11); g.closePath();
      g.fillStyle = '#3a1f5a'; g.fill(); g.stroke();
      g.fillStyle = I.trim; g.beginPath(); g.moveTo(hx - 10, hy - 10); g.lineTo(hx + 9, hy - 11); g.lineTo(hx + 8.4, hy - 13.4); g.lineTo(hx - 9.4, hy - 12.6); g.closePath(); g.fill();
      if (I.t >= 1) poly(g, [hx + 1, hy - 15.5, hx + 2.2, hy - 12.8, hx + 4.8, hy - 12.6, hx + 2.8, hy - 11, hx + 3.4, hy - 8.4, hx + 1, hy - 10, hx - 1.4, hy - 8.4, hx - 0.8, hy - 11, hx - 2.8, hy - 12.6, hx - 0.2, hy - 12.8], '#ffe14d');
      break;
    }
    case 'crown': poly(g, [hx - 7, hy - 11, hx - 8, hy - 19, hx - 4, hy - 15, hx, hy - 21, hx + 4, hy - 15, hx + 8, hy - 19, hx + 7, hy - 11], radial(g, hx, hy - 16, 8, '#fff6c0', '#d8a01a'), OUT, 0.9); ell(g, hx, hy - 14, 1.5, 1.5, I.ec); ell(g, hx - 5, hy - 13, 1, 1, '#ff3d6e'); ell(g, hx + 5, hy - 13, 1, 1, '#3df5ff'); break;
    case 'halo': case 'halo_dark': {
      const c = acc === 'halo' ? '#fff3b0' : '#ff1f3d';
      g.strokeStyle = rgba(c, 0.35); g.lineWidth = 4; g.beginPath(); g.ellipse(hx - 1, hy - 18, 9.5, 2.8, -0.1, 0, TAU); g.stroke();
      g.strokeStyle = c; g.lineWidth = 1.6; g.stroke();
      if (acc === 'halo_dark') for (let i = 0; i < 6; i++) { const a = i * TAU / 6; poly(g, [hx - 1 + Math.cos(a) * 9.5, hy - 18 + Math.sin(a) * 2.8, hx - 1 + Math.cos(a) * 13, hy - 21 + Math.sin(a) * 2, hx - 1 + Math.cos(a + 0.2) * 9.5, hy - 18 + Math.sin(a + 0.2) * 2.8], c); }
      break;
    }
    case 'clock': g.strokeStyle = gold; g.lineWidth = 1.1; ell(g, hx + 7, hy - 11, 4, 4, '#fff8e0', gold, 1.1); g.beginPath(); g.moveTo(hx + 7, hy - 11); g.lineTo(hx + 7, hy - 13.5); g.moveTo(hx + 7, hy - 11); g.lineTo(hx + 9, hy - 11); g.strokeStyle = '#2a2a4a'; g.lineWidth = 0.7; g.stroke(); break;
    case 'flower': for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ell(g, hx - 8 + Math.cos(a) * 2.2, hy - 10 + Math.sin(a) * 2.2, 1.8, 1.8, '#ff8ac8'); } ell(g, hx - 8, hy - 10, 1.2, 1.2, '#ffe14d'); ell(g, hx - 3, hy - 12.5, 1.6, 1.6, '#ffffff'); break;
    case 'band': g.fillStyle = I.trim; g.beginPath(); g.moveTo(hx - 12.5, hy - 5); g.lineTo(hx + 12, hy - 7); g.lineTo(hx + 12, hy - 4.5); g.lineTo(hx - 12.5, hy - 2.5); g.closePath(); g.fill(); poly(g, [hx - 12, hy - 4, hx - 21 - P.wind * 5, hy - 1 + P.sway, hx - 19 - P.wind * 5, hy + 2 + P.sway], I.trim, OUT, 0.6); break;
    case 'helm': g.beginPath(); g.arc(hx, hy - 2, 13.4, Math.PI, Math.PI * 2); g.closePath(); g.fillStyle = radial(g, hx - 3, hy - 10, 14, '#ffffff', '#7a84a0'); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke(); g.fillStyle = '#c0c4d4'; g.fillRect(hx - 13.4, hy - 3.4, 26.8, 2.2); poly(g, [hx - 1, hy - 15, hx, hy - 20, hx + 1.2, hy - 15], '#dfe6f4', OUT, 0.6); break;
    default: break;
  }
  // 高レアの額飾り（頭の装飾が無い場合）
  if (I.t >= 6 && (acc === 'none' || acc === 'wings6' || acc === 'wings')) {
    g.strokeStyle = gold; g.lineWidth = 1.1; g.beginPath(); g.arc(hx, hy - 1, 12.2, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    poly(g, [hx, hy - 15, hx + 1.6, hy - 12.5, hx, hy - 10.5, hx - 1.6, hy - 12.5], radial(g, hx, hy - 12.5, 2, '#ffffff', I.ec), OUT, 0.5);
  }
}

function drawShield(g, I, x, y) {
  g.save(); g.translate(x, y); g.rotate(-0.1);
  g.beginPath(); g.moveTo(-6, -8); g.lineTo(6, -8); g.lineTo(6, 1); g.quadraticCurveTo(5, 7, 0, 10); g.quadraticCurveTo(-5, 7, -6, 1); g.closePath();
  g.fillStyle = radial(g, -1, -4, 10, '#ffffff', '#8a94b4'); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke();
  g.fillStyle = I.t >= 3 ? I.gold : I.trim; g.fillRect(-0.9, -6, 1.8, 13); g.fillRect(-4.5, -3, 9, 1.8);
  if (I.t >= 2) ell(g, 0, -2, 1.6, 1.6, I.ec);
  g.restore();
}

function drawFamiliar(g, I, P) {
  const y = -38 + P.sway * 1.5, x = 14;
  const gr = g.createRadialGradient(x, y, 0, x, y, 9); gr.addColorStop(0, rgba(I.ec, 0.55)); gr.addColorStop(1, rgba(I.ec, 0));
  g.fillStyle = gr; g.fillRect(x - 9, y - 9, 18, 18);
  ell(g, x, y, 3.6, 3.4, radial(g, x, y, 4, '#ffffff', I.trim), OUT, 0.7);
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(x - 4, y - 1.5, 3, 1.4, 0.5, 0, TAU); g.ellipse(x + 3.6, y - 2, 2.6, 1.2, -0.5, 0, TAU); g.fill();
  ell(g, x + 1, y - 0.3, 0.6, 0.8, '#1a1a3a'); ell(g, x + 2.6, y - 0.3, 0.55, 0.75, '#1a1a3a');
}
function drawOrbs(g, I, P) {
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + P.sway * 0.4, x = Math.cos(a) * 17, y = -34 + Math.sin(a) * 5;
    const gr = g.createRadialGradient(x, y, 0, x, y, 5); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, rgba(I.ec, 0.9)); gr.addColorStop(1, rgba(I.ec, 0));
    g.fillStyle = gr; g.fillRect(x - 5, y - 5, 10, 10);
  }
}

// ------------------------------------------------------------
// 全身
// ------------------------------------------------------------
/** キャラクターを描く。g の原点が足元。 */
export function drawHero(g, def, anim = 'idle', frame = 0) {
  const I = heroInfo(def);
  const P = heroPose(I, anim, frame);
  const c = I.cls, L = I.L;
  const hipY = -13.5 + P.bob;
  // ---- 背面 ----
  g.save(); g.translate(0, hipY); g.rotate(P.lean);
  const hx = 1, hy = -28.5;
  if (c === 'creator' || (c === 'primordial' && I.t >= 6)) drawBigHalo(g, I, hy, L.acc === 'halo_dark');
  if (c === 'chrono') drawClockRing(g, I, P, hy);
  if (L.acc === 'wings' || L.acc === 'wings6') drawWings(g, I, P, L.acc === 'wings6');
  if (I.t >= 5) drawRibbons(g, I, P);
  drawCape(g, I, P);
  if (c === 'assassin') drawScarf(g, I, P);
  if (c === 'archer') drawQuiver(g, I);
  drawBackHair(g, I, P, hx, hy);
  // 後ろの腕
  const bs = [-5.8, -15.2];
  const bp = armPts(bs[0], bs[1], P.ba, P.be);
  if (c === 'paladin') drawShield(g, I, bp[4] - 1, bp[5] - 2);
  if (I.weapon === 'dagger') { g.save(); g.translate(bp[4], bp[5]); g.rotate(P.ba > 1 ? 1.9 : 2.6); drawWeapon(g, 'dagger', { trim: I.trim, elem: I.ec, tier: I.t }); g.restore(); }
  limb(g, bp, 3.4, shade(sleeveCol(I), -0.18));
  ell(g, bp[4], bp[5], 2.3, 2.3, shade(I.skin, -0.08), OUT, 0.8);
  g.restore();
  // ---- 脚 ----
  drawLeg(g, I, -2.6, hipY + 0.5, P.bf[0] - 1, P.bf[1], false);
  drawLeg(g, I, 2.6, hipY + 0.5, P.ff[0] + 1.5, P.ff[1], true);
  // ---- 上半身 ----
  g.save(); g.translate(0, hipY); g.rotate(P.lean);
  drawLower(g, I, P);
  drawTorso(g, I, P);
  drawShoulders(g, I);
  // 首
  g.fillStyle = shade(I.skin, -0.12); g.fillRect(-1.6, -18.5, 3.6, 3);
  drawHead(g, I, P, hx, hy);
  // 前の腕と武器
  const fs = [5.6, -15.2];
  const fp = armPts(fs[0], fs[1], P.fa, P.fe);
  const wk = I.weapon;
  if (wk !== 'fist') {
    g.save(); g.translate(fp[4], fp[5]);
    if (wk === 'circle') g.translate(4, 0);
    g.rotate(wk === 'circle' || wk === 'tome' ? 0 : P.wa);
    drawWeapon(g, wk, { trim: I.trim, elem: I.ec, tier: I.t });
    g.restore();
  }
  if (P.draw !== undefined && wk === 'bow') { // 弦と矢
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 0.6;
    g.beginPath(); g.moveTo(fp[4] - 1, fp[5] - 18); g.lineTo(fs[0] - 4 + (P.draw === 1 ? 4 : 0), fp[5]); g.lineTo(fp[4] - 1, fp[5] + 18); g.stroke();
    if (P.draw !== 1) { g.strokeStyle = '#d8c8a8'; g.lineWidth = 1; g.beginPath(); g.moveTo(fs[0] - 4, fp[5]); g.lineTo(fp[4] + 8, fp[5]); g.stroke(); poly(g, [fp[4] + 11, fp[5], fp[4] + 7, fp[5] - 1.6, fp[4] + 7, fp[5] + 1.6], I.t >= 2 ? I.ec : '#e8eef8'); }
    g.restore();
  }
  const sleeve = sleeveCol(I);
  limb(g, fp, 3.6, sleeve);
  if (ROBE.has(c) && c !== 'creator') { // 袖口
    const ex = fp[2], ey = fp[3], hx3 = fp[4], hy3 = fp[5];
    const ax = hx3 - ex, ay = hy3 - ey, len = Math.hypot(ax, ay) || 1, nx = -ay / len, ny = ax / len;
    poly(g, [ex + ax * 0.45 + nx * 2, ey + ay * 0.45 + ny * 2, hx3 - ax * 0.1 + nx * 3.6, hy3 - ay * 0.1 + ny * 3.6, hx3 - ax * 0.1 - nx * 3.6, hy3 - ay * 0.1 - ny * 3.6, ex + ax * 0.45 - nx * 2, ey + ay * 0.45 - ny * 2], sleeve, OUT, 0.8);
    if (I.t >= 2) { g.strokeStyle = I.t >= 3 ? I.gold : I.trim; g.lineWidth = 0.9; g.beginPath(); g.moveTo(hx3 - ax * 0.1 + nx * 3.6, hy3 - ay * 0.1 + ny * 3.6); g.lineTo(hx3 - ax * 0.1 - nx * 3.6, hy3 - ay * 0.1 - ny * 3.6); g.stroke(); }
  }
  if (c === 'berserker' || c === 'paladin' || c === 'dragoon') { // 籠手
    const ex = fp[2], ey = fp[3];
    limb(g, [ex + (fp[4] - ex) * 0.35, ey + (fp[5] - ey) * 0.35, fp[4], fp[5]], 4.2, I.t >= 3 ? I.gold : '#9aa4c0');
  }
  if (wk === 'fist') { g.save(); g.translate(fp[4], fp[5]); drawWeapon(g, 'fist', { trim: I.trim, elem: I.ec, tier: I.t }); g.restore(); }
  else ell(g, fp[4], fp[5], 2.4, 2.4, I.skin, OUT, 0.8);
  // 詠唱中の魔法陣
  if (P.cast > 0) {
    const mx = fp[4] + 7, my = fp[5] - 2;
    g.save(); g.translate(mx, my); g.scale(0.45, 1);
    g.strokeStyle = rgba(I.ec, 0.85 * P.cast); g.lineWidth = 1.3; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.stroke();
    g.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * TAU * 2 / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * 7.5, Math.sin(a) * 7.5); } g.stroke();
    g.restore();
  }
  if (c === 'summoner') drawFamiliar(g, I, P);
  if (c === 'primordial' || c === 'creator') drawOrbs(g, I, P);
  g.restore();
  // 高レアのきらめき
  if (I.t >= 3 && anim !== 'death') {
    const n = I.t >= 6 ? 4 : I.t >= 4 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + frame * 0.7, x = Math.cos(a) * 15, y = -32 + Math.sin(a * 1.3) * 18, r = 1.4 + (i % 2);
      g.fillStyle = rgba(i % 2 ? I.ec : '#ffffff', 0.9);
      g.beginPath(); g.moveTo(x, y - r * 2); g.lineTo(x + r * 0.4, y); g.lineTo(x, y + r * 2); g.lineTo(x - r * 0.4, y); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x - r * 2, y); g.lineTo(x, y + r * 0.4); g.lineTo(x + r * 2, y); g.lineTo(x, y - r * 0.4); g.closePath(); g.fill();
    }
  }
}

// ------------------------------------------------------------
// UI 用画像（data URL キャッシュ）
//   mode: full（全身・決めポーズ・足元の魔法陣）/ card（膝上）/ bust（胸から上）
// ------------------------------------------------------------
const urlCache = new Map();
export function heroArtURL(def, size = 128, mode = 'full', opts = {}) {
  const k = def.id + '_' + size + mode + (opts.silhouette ? 's' : '') + (opts.anim || '');
  if (urlCache.has(k)) return urlCache.get(k);
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const I = heroInfo(def);
  const aura = I.L.aura || (I.t >= 4 ? I.ec : null);
  let scale, ox, oy;
  if (mode === 'bust') { scale = size / 34; ox = size * 0.47; oy = size * 1.32; }
  else if (mode === 'card') { scale = size / 62; ox = size * 0.5; oy = size * 1.02; }
  else { scale = size / 74; ox = size * 0.5; oy = size * 0.9; }
  if (!opts.silhouette) {
    if (aura) {
      const gr = g.createRadialGradient(size / 2, size * 0.5, 2, size / 2, size * 0.5, size * 0.55);
      gr.addColorStop(0, rgba(aura, 0.5)); gr.addColorStop(1, rgba(aura, 0));
      g.fillStyle = gr; g.fillRect(0, 0, size, size);
    }
    if (mode === 'full') { // 足元の魔法陣
      g.save(); g.translate(ox, oy); g.scale(scale, scale * 0.32);
      g.strokeStyle = rgba(I.ec, 0.75); g.lineWidth = 1.2;
      g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.stroke();
      g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6 * 2; g.lineTo(Math.cos(a) * 24, Math.sin(a) * 24); } g.stroke();
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, rgba(I.ec, 0.4)); gr.addColorStop(1, rgba(I.ec, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fill();
      g.restore();
    }
  }
  g.save(); g.translate(ox, oy); g.scale(scale, scale);
  drawHero(g, def, opts.anim || (mode === 'full' ? 'hero' : 'idle'), 0);
  g.restore();
  if (opts.silhouette) {
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#0c0a18'; g.fillRect(0, 0, size, size);
  }
  const url = c.toDataURL();
  urlCache.set(k, url);
  return url;
}
export function clearHeroArtCache() { urlCache.clear(); }
