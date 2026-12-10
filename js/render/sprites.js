// =============================================================
// プロシージャル・スプライト
//   画像ファイルを使わず、キャラクター・敵・ボス・アイテムを Canvas で描画し、
//   解像度に応じてオフスクリーンにキャッシュする。
// =============================================================
import { shade, rgba } from '../core/util.js';

const cache = new Map();
let SCALE = 2;
export function setSpriteScale(s) {
  const q = Math.max(0.5, Math.round(s * 4) / 4);
  if (q !== SCALE) { SCALE = q; cache.clear(); }
}
export function clearSpriteCache() { cache.clear(); }
export function spriteScale() { return SCALE; }

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined' && !/iPhone|iPad|Safari/.test(navigator.userAgent || '')) {
    try { return new OffscreenCanvas(w, h); } catch (e) { /* fallthrough */ }
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

/** 指定サイズ（ワールド単位）・アンカーでスプライトを作成/取得 */
export function sprite(key, w, h, ax, ay, draw, scale) {
  const s = scale || SCALE;
  const k = key + '@' + s;
  let sp = cache.get(k);
  if (sp) return sp;
  const cw = Math.max(1, Math.ceil(w * s)), ch = Math.max(1, Math.ceil(h * s));
  const c = makeCanvas(cw, ch);
  const g = c.getContext('2d');
  g.scale(s, s);
  g.translate(ax, ay);
  g.lineJoin = 'round'; g.lineCap = 'round';
  draw(g);
  sp = { c, w, h, ax, ay };
  cache.set(k, sp);
  if (cache.size > 2500) { const first = cache.keys().next().value; cache.delete(first); }
  return sp;
}
/** 白く光るヒットフラッシュ版 */
export function flashOf(key, base) {
  const k = key + '#flash@' + SCALE;
  let sp = cache.get(k);
  if (sp) return sp;
  const c = makeCanvas(base.c.width, base.c.height);
  const g = c.getContext('2d');
  g.drawImage(base.c, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(0, 0, c.width, c.height);
  sp = { c, w: base.w, h: base.h, ax: base.ax, ay: base.ay };
  cache.set(k, sp);
  return sp;
}

// ------------------------------------------------------------
// 描画ヘルパー
// ------------------------------------------------------------
function ell(g, x, y, rx, ry, fill, stroke, lw = 1.2) {
  g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
function rr(g, x, y, w, h, r, fill, stroke, lw = 1.2) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
function poly(g, pts, fill, stroke, lw = 1.2) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
function radial(g, x, y, r, c1, c2) {
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  return gr;
}
const OUT = 'rgba(10,8,20,0.85)';

// ------------------------------------------------------------
// キャラクター（ちびキャラ）
//   原点は足元中央。高さ約 54 単位。右向きで描画。
// ------------------------------------------------------------
export function drawWeaponShape(g, kind, color, s = 1) {
  g.save();
  g.scale(s, s);
  const metal = '#e8eef8', dark = '#3a3f55';
  switch (kind) {
    case 'sword': poly(g, [0, 0, 2.2, -3, 2.2, -24, 0, -28, -2.2, -24, -2.2, -3], metal, OUT, 1); rr(g, -6, -2, 12, 3, 1.2, color, OUT, 1); rr(g, -1.4, 0, 2.8, 6, 1, '#6b4a2a'); break;
    case 'greatsword': poly(g, [0, 0, 3.8, -4, 3.8, -30, 0, -35, -3.8, -30, -3.8, -4], metal, OUT, 1); g.fillStyle = color; g.fillRect(-0.8, -28, 1.6, 22); rr(g, -8, -3, 16, 4, 1.5, color, OUT, 1); rr(g, -1.6, 0, 3.2, 8, 1, '#4a3a2a'); break;
    case 'dagger': poly(g, [0, 0, 1.8, -2, 1.8, -13, 0, -16, -1.8, -13, -1.8, -2], '#d8d0ff', OUT, 1); rr(g, -4, -1.5, 8, 2.5, 1, color, OUT, 0.8); break;
    case 'spear': g.strokeStyle = '#7a5a3a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 8); g.lineTo(0, -30); g.stroke(); poly(g, [0, -42, 3.5, -31, 0, -28, -3.5, -31], metal, OUT, 1); rr(g, -4, -29, 8, 2.5, 1, color); break;
    case 'bow': g.strokeStyle = '#8a5a2a'; g.lineWidth = 2.6; g.beginPath(); g.arc(-6, -10, 16, -1.1, 1.1); g.stroke(); g.strokeStyle = '#f0f0f0'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-6 + 16 * Math.cos(-1.1), -10 + 16 * Math.sin(-1.1)); g.lineTo(-6 + 16 * Math.cos(1.1), -10 + 16 * Math.sin(1.1)); g.stroke(); ell(g, 9.5, -10, 2, 2, color); break;
    case 'staff': g.strokeStyle = '#6b4a2a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 8); g.lineTo(0, -28); g.stroke(); ell(g, 0, -32, 5, 5, radial(g, 0, -32, 5, '#ffffff', color), OUT, 1); g.strokeStyle = '#c9a227'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, -32, 6.5, 0.4, Math.PI - 0.4); g.stroke(); break;
    case 'tome': rr(g, -7, -9, 14, 16, 2, color, OUT, 1); rr(g, -5.5, -7.5, 11, 13, 1.5, '#f4ecd8'); g.strokeStyle = shade(color, -0.3); g.lineWidth = 1; g.beginPath(); g.moveTo(0, -7); g.lineTo(0, 5); g.stroke(); ell(g, 0, -1, 2.5, 2.5, '#ffe14d'); break;
    case 'scythe': g.strokeStyle = '#3a2a3a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 8); g.lineTo(0, -30); g.stroke(); g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(-20, -34, -24, -18); g.quadraticCurveTo(-14, -27, 0, -25); g.closePath(); g.fillStyle = '#d8d8e8'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke(); ell(g, 0, -30, 2.2, 2.2, color); break;
    case 'axe': g.strokeStyle = '#6b4a2a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -24); g.stroke(); g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(14, -30, 13, -14); g.quadraticCurveTo(8, -18, 0, -16); g.closePath(); g.fillStyle = metal; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke(); break;
    case 'hammer': g.strokeStyle = '#6b4a2a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -22); g.stroke(); rr(g, -8, -30, 16, 10, 2, '#8a8fa8', OUT, 1); g.fillStyle = color; g.fillRect(-8, -26, 16, 2); break;
    case 'circle': g.strokeStyle = color; g.lineWidth = 1.3; g.beginPath(); g.arc(0, -10, 9, 0, Math.PI * 2); g.stroke(); g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - Math.PI / 2; g.lineTo(Math.cos(a * 2) * 7, -10 + Math.sin(a * 2) * 7); } g.closePath(); g.stroke(); ell(g, 0, -10, 2, 2, '#ffffff'); break;
    case 'fist': ell(g, 0, -2, 4.5, 4, color, OUT, 1); break;
    default: break;
  }
  g.restore();
}

/** ちびキャラ描画（look は characters.js の look） */
export function drawChibi(g, L, o = {}) {
  const fr = o.frame || 0; // 0..3 歩行
  const walk = o.walk ? Math.sin(fr / 4 * Math.PI * 2) : 0;
  const bob = o.walk ? Math.abs(walk) * -1.5 : (fr % 2) * -0.8;
  const skin = L.skin, hair = L.hair, out = L.outfit, trim = L.trim;
  g.save();
  g.translate(0, bob);
  // 翼（背面）
  if (L.acc === 'wings' || L.acc === 'wings6') {
    const n = L.acc === 'wings6' ? 3 : 1;
    for (let k = 0; k < n; k++) {
      const yo = -30 + k * 6, sc = 1 - k * 0.18;
      g.save(); g.translate(-4, yo); g.scale(sc, sc);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-22, -16, -26, 4); g.quadraticCurveTo(-16, 0, -14, 8); g.quadraticCurveTo(-8, 4, 0, 6); g.closePath();
      g.fillStyle = rgba(L.cape || '#ffffff', 0.92); g.fill(); g.strokeStyle = rgba('#ffffff', 0.9); g.lineWidth = 0.8; g.stroke();
      g.restore();
    }
  }
  // マント
  if (L.cape) {
    const wv = o.walk ? walk * 2 : Math.sin(fr) * 0.8;
    g.beginPath(); g.moveTo(-8, -27); g.quadraticCurveTo(-16, -14, -15 + wv, -3); g.lineTo(5, -3); g.lineTo(8, -27); g.closePath();
    g.fillStyle = L.cape; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke();
  }
  // 後ろ髪
  if (['long', 'twin', 'pony'].includes(L.hairStyle)) {
    g.fillStyle = shade(hair, -0.15);
    if (L.hairStyle === 'long') { g.beginPath(); g.moveTo(-12, -38); g.quadraticCurveTo(-15, -20, -9, -14); g.lineTo(9, -14); g.quadraticCurveTo(14, -24, 12, -38); g.closePath(); g.fill(); }
    if (L.hairStyle === 'twin') { ell(g, -13, -28, 4, 9, shade(hair, -0.1), OUT, 0.8); ell(g, 13, -28, 4, 9, shade(hair, -0.1), OUT, 0.8); }
    if (L.hairStyle === 'pony') { g.beginPath(); g.moveTo(-10, -40); g.quadraticCurveTo(-22, -34, -18, -20); g.quadraticCurveTo(-14, -28, -8, -32); g.closePath(); g.fill(); }
  }
  // 脚
  const lg = walk * 3;
  rr(g, -6 + lg * 0.4, -12, 5, 12, 2, shade(out, -0.35), OUT, 1);
  rr(g, 1 - lg * 0.4, -12, 5, 12, 2, shade(out, -0.35), OUT, 1);
  rr(g, -7 + lg * 0.4, -3, 6.5, 3.5, 1.5, '#3a2a22');
  rr(g, 0.5 - lg * 0.4, -3, 6.5, 3.5, 1.5, '#3a2a22');
  // 胴体
  g.beginPath(); g.moveTo(-8, -27); g.lineTo(8, -27); g.lineTo(10, -10); g.lineTo(-10, -10); g.closePath();
  g.fillStyle = radial(g, 0, -20, 14, shade(out, 0.2), shade(out, -0.15)); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = trim; g.fillRect(-9.5, -15, 19, 2.4);
  g.beginPath(); g.moveTo(-3, -27); g.lineTo(0, -21); g.lineTo(3, -27); g.strokeStyle = trim; g.lineWidth = 1.4; g.stroke();
  // 腕（後ろ側）
  ell(g, -9, -19 - walk, 3.2, 3.2, skin, OUT, 1);
  // 頭
  ell(g, 0, -37, 12.5, 12, radial(g, 0, -37, 13, shade(skin, 0.15), skin), OUT, 1.3);
  // 目
  if (L.acc !== 'mask') {
    ell(g, 3, -35.5, 2.1, 3, L.eye); ell(g, 8.5, -35.5, 1.8, 2.8, L.eye);
    ell(g, 3.6, -36.6, 0.8, 0.9, '#fff'); ell(g, 9, -36.6, 0.7, 0.8, '#fff');
    g.strokeStyle = 'rgba(60,30,30,0.7)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(5, -30.5); g.lineTo(6.6, -30.5); g.stroke();
    ell(g, 0.5, -31.5, 1.6, 0.9, 'rgba(255,120,120,0.35)'); ell(g, 10, -31.5, 1.3, 0.8, 'rgba(255,120,120,0.35)');
  } else {
    rr(g, -2, -34, 13, 6, 2, '#20202a'); ell(g, 3, -36, 2, 1.5, L.eye); ell(g, 8.5, -36, 2, 1.5, L.eye);
  }
  // 前髪・髪型
  g.fillStyle = hair; g.strokeStyle = OUT; g.lineWidth = 1.1;
  const hs = L.hairStyle;
  if (hs === 'hood') {
    g.beginPath(); g.arc(0, -38, 14, Math.PI * 0.95, Math.PI * 2.05); g.quadraticCurveTo(14, -30, 12, -26); g.lineTo(10, -36); g.quadraticCurveTo(0, -46, -10, -36); g.lineTo(-12, -26); g.quadraticCurveTo(-14, -30, -14, -38); g.fillStyle = L.cape || hair; g.fill(); g.stroke();
  } else if (hs === 'helm') {
    g.beginPath(); g.arc(0, -39, 13.5, Math.PI, Math.PI * 2); g.lineTo(13.5, -33); g.lineTo(9, -33); g.lineTo(9, -38); g.lineTo(-13.5, -38); g.closePath(); g.fillStyle = '#b8c0d8'; g.fill(); g.stroke();
    g.fillStyle = L.trim; g.fillRect(-13, -40, 26, 2);
    g.beginPath(); g.moveTo(0, -52); g.quadraticCurveTo(-6, -60, -12, -58); g.quadraticCurveTo(-6, -54, -2, -50); g.fillStyle = hair; g.fill();
  } else {
    g.beginPath();
    g.arc(0, -38, 13, Math.PI * 1.02, Math.PI * 1.98);
    if (hs === 'spiky') { g.lineTo(13, -36); g.lineTo(10, -40); g.lineTo(8, -34); g.lineTo(5, -40); g.lineTo(2, -35); g.lineTo(-2, -41); g.lineTo(-6, -36); g.lineTo(-9, -41); g.lineTo(-13, -33); }
    else if (hs === 'bob') { g.quadraticCurveTo(15, -30, 12, -27); g.lineTo(10, -36); g.quadraticCurveTo(4, -40, -2, -36); g.lineTo(-10, -37); g.lineTo(-12, -27); g.quadraticCurveTo(-15, -30, -13, -38); }
    else { g.lineTo(13, -34); g.quadraticCurveTo(8, -42, 2, -37); g.quadraticCurveTo(-4, -42, -8, -36); g.lineTo(-13, -30); }
    g.closePath(); g.fill(); g.stroke();
    if (hs === 'spiky') { g.beginPath(); g.moveTo(-8, -48); g.lineTo(-4, -54); g.lineTo(-1, -49); g.lineTo(4, -55); g.lineTo(6, -49); g.fill(); }
    if (hs === 'pony' || hs === 'twin') { ell(g, -11, -42, 3, 2.5, L.trim); }
  }
  // アクセサリ
  switch (L.acc) {
    case 'hat': poly(g, [-15, -44, 15, -44, 4, -47, 2, -64, -6, -48], '#3a1a5a', OUT, 1); g.fillStyle = L.trim; g.fillRect(-11, -47, 20, 2); break;
    case 'ears': poly(g, [-11, -44, -9, -56, -3, -47], hair, OUT, 1); poly(g, [3, -48, 9, -57, 11, -44], hair, OUT, 1); poly(g, [-9, -46, -8.5, -52, -5, -47], '#ffb3c8'); break;
    case 'horns': g.fillStyle = '#2a2030'; g.beginPath(); g.moveTo(-8, -46); g.quadraticCurveTo(-14, -54, -10, -60); g.quadraticCurveTo(-9, -52, -4, -48); g.fill(); g.beginPath(); g.moveTo(8, -46); g.quadraticCurveTo(14, -54, 10, -60); g.quadraticCurveTo(9, -52, 4, -48); g.fill(); break;
    case 'crown': poly(g, [-8, -47, -8, -55, -4, -50, 0, -57, 4, -50, 8, -55, 8, -47], '#ffd34f', OUT, 1); ell(g, 0, -51, 1.4, 1.4, '#ff3d6e'); break;
    case 'halo': case 'halo_dark': g.strokeStyle = L.acc === 'halo' ? '#fff3b0' : '#ff1f3d'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, -55, 9, 3, 0, 0, Math.PI * 2); g.stroke(); break;
    case 'clock': g.strokeStyle = '#ffd34f'; g.lineWidth = 1.2; g.beginPath(); g.arc(10, -48, 5, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(10, -48); g.lineTo(10, -51); g.moveTo(10, -48); g.lineTo(12, -48); g.stroke(); break;
    case 'flower': ell(g, -9, -47, 3, 3, '#ff8ac8'); ell(g, -9, -47, 1.2, 1.2, '#ffe14d'); ell(g, -4, -49, 2.4, 2.4, '#ffffff'); break;
    case 'band': g.fillStyle = L.trim; g.fillRect(-12.5, -44, 25, 2.6); poly(g, [-12, -43, -20, -40, -18, -37], L.trim); break;
    case 'helm': g.beginPath(); g.arc(0, -40, 13.5, Math.PI, Math.PI * 2); g.fillStyle = '#8a8fa8'; g.fill(); g.strokeStyle = OUT; g.stroke(); g.fillStyle = '#c0c4d4'; g.fillRect(-13, -41, 26, 2.2); break;
    default: break;
  }
  // 武器 + 前の腕
  if (o.weapon !== false) {
    g.save();
    g.translate(11, -17 - walk * 0.5);
    g.rotate(o.atk ? 0.9 : 0.35);
    drawWeaponShape(g, L.weapon, L.trim);
    g.restore();
  }
  ell(g, 10, -18 - walk * 0.5, 3.4, 3.4, skin, OUT, 1);
  g.restore();
}

export function charSprite(id, L, frame, walk, flip, atk) {
  const key = 'ch_' + id + '_' + frame + '_' + (walk ? 1 : 0) + (atk ? 'a' : '') + (flip ? 'f' : '');
  return sprite(key, 90, 96, 45, 80, (g) => { if (flip) g.scale(-1, 1); drawChibi(g, L, { frame, walk, atk }); });
}

// ------------------------------------------------------------
// 敵
//   原点は胴体中心。半径 r（ワールド単位）に合わせて描画。
// ------------------------------------------------------------
const ENEMY_DRAW = {
  slime(g, r, f, c1, c2) {
    const sq = [0, 0.08, 0, -0.06][f];
    g.save(); g.scale(1 + sq, 1 - sq);
    g.beginPath(); g.moveTo(-r, r * 0.6); g.quadraticCurveTo(-r * 1.05, -r * 0.9, 0, -r); g.quadraticCurveTo(r * 1.05, -r * 0.9, r, r * 0.6); g.quadraticCurveTo(0, r * 0.85, -r, r * 0.6); g.closePath();
    g.fillStyle = radial(g, 0, -r * 0.2, r * 1.2, shade(c1, 0.35), c2); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.3; g.stroke();
    ell(g, -r * 0.35, -r * 0.5, r * 0.22, r * 0.14, 'rgba(255,255,255,0.7)');
    ell(g, r * 0.05, -r * 0.05, r * 0.13, r * 0.2, '#1a1a1a'); ell(g, r * 0.45, -r * 0.05, r * 0.13, r * 0.2, '#1a1a1a');
    ell(g, r * 0.09, -r * 0.12, r * 0.05, r * 0.06, '#fff'); ell(g, r * 0.49, -r * 0.12, r * 0.05, r * 0.06, '#fff');
    g.restore();
  },
  jelly(g, r, f, c1, c2) {
    g.globalAlpha = 0.85; ENEMY_DRAW.slime(g, r, f, c1, c2); g.globalAlpha = 1;
    ell(g, -r * 0.2, r * 0.2, r * 0.18, r * 0.18, rgba(c2, 0.6)); ell(g, r * 0.3, r * 0.35, r * 0.12, r * 0.12, rgba(c2, 0.6));
  },
  bat(g, r, f, c1, c2) {
    const wing = [0, 0.6, 1, 0.6][f];
    g.fillStyle = c2; g.strokeStyle = OUT; g.lineWidth = 1;
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(s * r * 0.3, -r * 0.1);
      g.quadraticCurveTo(s * r * 1.4, -r * (1.1 - wing * 0.9), s * r * 1.7, r * (0.1 + wing * 0.3));
      g.quadraticCurveTo(s * r * 1.2, r * 0.1, s * r * 1.1, r * 0.45); g.quadraticCurveTo(s * r * 0.8, r * 0.1, s * r * 0.3, r * 0.3); g.closePath(); g.fill(); g.stroke();
    }
    ell(g, 0, 0, r * 0.6, r * 0.65, radial(g, 0, 0, r * 0.7, shade(c1, 0.3), c1), OUT, 1.2);
    poly(g, [-r * 0.45, -r * 0.4, -r * 0.3, -r * 0.95, -r * 0.1, -r * 0.5], c1, OUT, 1);
    poly(g, [r * 0.45, -r * 0.4, r * 0.3, -r * 0.95, r * 0.1, -r * 0.5], c1, OUT, 1);
    ell(g, r * 0.05, -r * 0.1, r * 0.12, r * 0.12, '#ff3b3b'); ell(g, r * 0.35, -r * 0.1, r * 0.12, r * 0.12, '#ff3b3b');
    poly(g, [r * 0.1, r * 0.2, r * 0.17, r * 0.38, r * 0.24, r * 0.2], '#fff');
  },
  goblin(g, r, f, c1, c2) {
    const lg = [0, 1, 0, -1][f] * r * 0.15;
    rr(g, -r * 0.45 + lg, r * 0.4, r * 0.35, r * 0.55, 2, shade(c1, -0.3), OUT, 1);
    rr(g, r * 0.1 - lg, r * 0.4, r * 0.35, r * 0.55, 2, shade(c1, -0.3), OUT, 1);
    rr(g, -r * 0.6, -r * 0.1, r * 1.2, r * 0.7, r * 0.2, c2, OUT, 1.1);
    ell(g, 0, -r * 0.45, r * 0.62, r * 0.55, radial(g, 0, -r * 0.45, r * 0.7, shade(c1, 0.3), c1), OUT, 1.2);
    poly(g, [-r * 0.55, -r * 0.55, -r * 1.05, -r * 0.8, -r * 0.5, -r * 0.3], c1, OUT, 1);
    poly(g, [r * 0.55, -r * 0.55, r * 1.05, -r * 0.8, r * 0.5, -r * 0.3], c1, OUT, 1);
    ell(g, r * 0.12, -r * 0.5, r * 0.1, r * 0.12, '#ffe14d'); ell(g, r * 0.4, -r * 0.5, r * 0.1, r * 0.12, '#ffe14d');
    g.strokeStyle = '#2a1a0a'; g.lineWidth = 1; g.beginPath(); g.moveTo(r * 0.1, -r * 0.25); g.lineTo(r * 0.45, -r * 0.28); g.stroke();
    g.save(); g.translate(r * 0.7, r * 0.1); g.rotate(-0.6 + [0, 0.2, 0, -0.2][f]);
    rr(g, -r * 0.12, -r * 0.9, r * 0.28, r * 0.95, r * 0.1, '#8a5a2a', OUT, 1); g.restore();
  },
  mushroom(g, r, f, c1, c2) {
    const sq = [0, 0.05, 0, -0.04][f];
    rr(g, -r * 0.4, -r * 0.1, r * 0.8, r * 0.95, r * 0.25, c2, OUT, 1.1);
    ell(g, r * 0.1, r * 0.3, r * 0.08, r * 0.1, '#1a1a1a'); ell(g, -r * 0.15, r * 0.3, r * 0.08, r * 0.1, '#1a1a1a');
    g.save(); g.scale(1 + sq, 1 - sq);
    g.beginPath(); g.moveTo(-r * 1.05, -r * 0.05); g.quadraticCurveTo(-r, -r * 1.15, 0, -r * 1.1); g.quadraticCurveTo(r, -r * 1.15, r * 1.05, -r * 0.05); g.closePath();
    g.fillStyle = radial(g, 0, -r * 0.6, r, shade(c1, 0.3), c1); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.2; g.stroke();
    ell(g, -r * 0.45, -r * 0.55, r * 0.17, r * 0.13, '#fff'); ell(g, r * 0.2, -r * 0.8, r * 0.14, r * 0.11, '#fff'); ell(g, r * 0.6, -r * 0.35, r * 0.12, r * 0.1, '#fff');
    g.restore();
  },
  boar(g, r, f, c1, c2) {
    const lg = [0, 1, 0, -1][f] * r * 0.12;
    for (const x of [-0.55, -0.2, 0.25, 0.55]) rr(g, r * x - r * 0.1 + (x > 0 ? lg : -lg), r * 0.25, r * 0.2, r * 0.5, 2, shade(c1, -0.35), OUT, 1);
    ell(g, 0, 0, r * 0.95, r * 0.6, radial(g, 0, -r * 0.2, r, shade(c1, 0.25), c1), OUT, 1.3);
    g.strokeStyle = shade(c1, -0.4); g.lineWidth = 1.2; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(r * i * 0.2, -r * 0.55); g.lineTo(r * i * 0.2 - r * 0.1, -r * 0.75); g.stroke(); }
    ell(g, r * 0.8, -r * 0.05, r * 0.38, r * 0.35, shade(c1, 0.1), OUT, 1.1);
    ell(g, r * 1.08, r * 0.02, r * 0.14, r * 0.12, '#d89a8a', OUT, 0.8);
    poly(g, [r * 0.85, r * 0.15, r * 1.15, r * 0.05, r * 0.95, r * 0.28], c2, OUT, 0.8);
    ell(g, r * 0.82, -r * 0.18, r * 0.07, r * 0.08, '#ff3b3b');
  },
  skeleton(g, r, f, c1, c2) {
    const lg = [0, 1, 0, -1][f] * r * 0.12;
    g.strokeStyle = c1; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(-r * 0.2, r * 0.3); g.lineTo(-r * 0.3 + lg, r * 0.95); g.moveTo(r * 0.2, r * 0.3); g.lineTo(r * 0.3 - lg, r * 0.95); g.stroke();
    rr(g, -r * 0.4, -r * 0.1, r * 0.8, r * 0.5, r * 0.12, c2, OUT, 1);
    g.strokeStyle = c1; g.lineWidth = 1.3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-r * 0.3, r * i * 0.13); g.lineTo(r * 0.3, r * i * 0.13); g.stroke(); }
    ell(g, 0, -r * 0.5, r * 0.5, r * 0.48, c1, OUT, 1.2);
    ell(g, r * 0.12, -r * 0.5, r * 0.12, r * 0.14, '#1a1010'); ell(g, r * 0.35, -r * 0.5, r * 0.11, r * 0.13, '#1a1010');
    ell(g, r * 0.12, -r * 0.5, r * 0.04, r * 0.05, '#ff5a3a'); ell(g, r * 0.35, -r * 0.5, r * 0.04, r * 0.05, '#ff5a3a');
    g.strokeStyle = '#8a5a2a'; g.lineWidth = 2; g.beginPath(); g.arc(r * 0.45, 0, r * 0.7, -1.2, 1.2); g.stroke();
    g.strokeStyle = '#ddd'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(r * 0.45 + r * 0.7 * Math.cos(-1.2), r * 0.7 * Math.sin(-1.2)); g.lineTo(r * 0.45 + r * 0.7 * Math.cos(1.2), r * 0.7 * Math.sin(1.2)); g.stroke();
  },
  wisp(g, r, f, c1, c2) {
    const fl = [0, 1, 2, 1][f];
    g.beginPath(); g.moveTo(0, -r * (1.5 + fl * 0.12)); g.quadraticCurveTo(r * 0.9, -r * 0.4, r * 0.75, r * 0.25); g.quadraticCurveTo(0, r, -r * 0.75, r * 0.25); g.quadraticCurveTo(-r * 0.9, -r * 0.4, 0, -r * (1.5 + fl * 0.12));
    g.fillStyle = radial(g, 0, 0, r * 1.2, '#ffffff', c2); g.fill();
    ell(g, 0, r * 0.05, r * 0.55, r * 0.55, radial(g, 0, 0, r * 0.6, '#ffffff', c1));
    ell(g, -r * 0.18, 0, r * 0.1, r * 0.16, '#1a2a5a'); ell(g, r * 0.18, 0, r * 0.1, r * 0.16, '#1a2a5a');
  },
  treant(g, r, f, c1, c2) {
    const lg = [0, 1, 0, -1][f] * r * 0.1;
    rr(g, -r * 0.5 + lg, r * 0.45, r * 0.35, r * 0.5, 3, shade(c1, -0.2), OUT, 1);
    rr(g, r * 0.15 - lg, r * 0.45, r * 0.35, r * 0.5, 3, shade(c1, -0.2), OUT, 1);
    rr(g, -r * 0.6, -r * 0.5, r * 1.2, r * 1.05, r * 0.25, radial(g, 0, 0, r, shade(c1, 0.2), c1), OUT, 1.3);
    g.strokeStyle = shade(c1, -0.35); g.lineWidth = 1.2; for (const x of [-0.3, 0, 0.3]) { g.beginPath(); g.moveTo(r * x, -r * 0.4); g.lineTo(r * x + r * 0.05, r * 0.4); g.stroke(); }
    ell(g, -r * 0.2, -r * 0.1, r * 0.1, r * 0.12, '#ffe14d'); ell(g, r * 0.2, -r * 0.1, r * 0.1, r * 0.12, '#ffe14d');
    for (const [x, y, s] of [[-0.6, -0.9, 0.5], [0.1, -1.1, 0.6], [0.6, -0.8, 0.45], [-0.15, -0.75, 0.4]]) ell(g, r * x, r * y, r * s, r * s * 0.85, radial(g, r * x, r * y, r * s, shade(c2, 0.3), c2), OUT, 1);
    g.strokeStyle = shade(c1, -0.2); g.lineWidth = 3; g.beginPath(); g.moveTo(-r * 0.55, -r * 0.2); g.lineTo(-r * 1.0, -r * (0.5 + [0, 0.1, 0, -0.1][f])); g.moveTo(r * 0.55, -r * 0.2); g.lineTo(r * 1.0, -r * (0.45 - [0, 0.1, 0, -0.1][f])); g.stroke();
  },
  beetle(g, r, f, c1, c2) {
    const lg = [0, 1, 0, -1][f] * 0.3;
    g.strokeStyle = '#1a1010'; g.lineWidth = 1.6;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(r * i * 0.35, 0); g.lineTo(r * i * 0.45 - r * 0.2, r * (0.75 + (i ? lg : -lg) * 0.2)); g.moveTo(r * i * 0.35, 0); g.lineTo(r * i * 0.45 + r * 0.2, r * (0.75 - (i ? lg : -lg) * 0.2)); g.stroke(); }
    ell(g, 0, 0, r * 0.95, r * 0.7, radial(g, 0, -r * 0.3, r, shade(c1, 0.35), c1), OUT, 1.3);
    g.strokeStyle = shade(c1, 0.3); g.lineWidth = 1; g.beginPath(); g.moveTo(0, -r * 0.65); g.lineTo(0, r * 0.65); g.stroke();
    ell(g, r * 0.85, -r * 0.1, r * 0.35, r * 0.3, '#1a1010', OUT, 1);
    ell(g, -r * 0.3, -r * 0.25, r * 0.22, r * 0.18, c2); ell(g, r * 0.3, r * 0.25, r * 0.18, r * 0.15, c2);
    g.strokeStyle = '#c0a080'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-r * 0.8, -r * 0.2); g.quadraticCurveTo(-r * 1.2, -r * 0.8, -r * 0.9, -r * 1.1); g.stroke();
    ell(g, -r * 0.9, -r * 1.15, r * 0.15, r * 0.15, f % 2 ? '#ffe14d' : '#ff6b3d');
  },
  caster(g, r, f, c1, c2) {
    g.beginPath(); g.moveTo(-r * 0.7, r * 0.9); g.lineTo(-r * 0.45, -r * 0.3); g.lineTo(r * 0.45, -r * 0.3); g.lineTo(r * 0.7, r * 0.9); g.closePath();
    g.fillStyle = c2; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.2; g.stroke();
    ell(g, 0, -r * 0.45, r * 0.5, r * 0.45, c1, OUT, 1.1);
    poly(g, [-r * 0.65, -r * 0.4, 0, -r * 1.5, r * 0.65, -r * 0.4, 0, -r * 0.7], shade(c2, -0.1), OUT, 1.1);
    ell(g, r * 0.12, -r * 0.45, r * 0.09, r * 0.1, '#ff5aff'); ell(g, r * 0.35, -r * 0.45, r * 0.09, r * 0.1, '#ff5aff');
    g.strokeStyle = '#6b4a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(r * 0.8, r * 0.9); g.lineTo(r * 0.8, -r * 0.9); g.stroke();
    ell(g, r * 0.8, -r * 1.05, r * 0.2, r * 0.2, f % 2 ? '#ff8aff' : '#b06bff');
  },
  wolf(g, r, f, c1, c2) {
    const lg = [0, 1, 0, -1][f] * r * 0.15;
    for (const x of [-0.55, -0.25, 0.25, 0.55]) rr(g, r * x - r * 0.08 + (x > 0 ? lg : -lg), r * 0.2, r * 0.17, r * 0.55, 2, shade(c1, -0.25), OUT, 1);
    g.beginPath(); g.moveTo(-r * 0.85, -r * 0.1); g.quadraticCurveTo(-r * 1.4, -r * 0.5, -r * 1.3, -r * 0.8); g.quadraticCurveTo(-r * 1.1, -r * 0.4, -r * 0.8, -r * 0.3); g.fillStyle = c2; g.fill();
    ell(g, 0, 0, r * 0.9, r * 0.48, radial(g, 0, -r * 0.2, r, shade(c1, 0.3), c1), OUT, 1.2);
    ell(g, 0, r * 0.1, r * 0.6, r * 0.25, rgba(c2, 0.8));
    poly(g, [r * 0.55, -r * 0.3, r * 1.25, -r * 0.2, r * 1.3, r * 0.1, r * 0.75, r * 0.2], c1, OUT, 1.1);
    poly(g, [r * 0.6, -r * 0.3, r * 0.7, -r * 0.75, r * 0.9, -r * 0.3], c1, OUT, 1);
    ell(g, r * 0.95, -r * 0.12, r * 0.07, r * 0.07, '#9ff0ff');
  },
  goldgob(g, r, f, c1, c2) {
    ENEMY_DRAW.goblin(g, r, f, '#c8a84a', '#6b4a1a');
    ell(g, -r * 0.6, -r * 0.1, r * 0.55, r * 0.6, radial(g, -r * 0.6, -r * 0.1, r * 0.6, '#fff0a0', '#c08a2a'), OUT, 1.1);
    g.fillStyle = '#6b4a1a'; g.font = 'bold ' + (r * 0.6) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', -r * 0.6, 0);
  },
};

export function enemySprite(type, spriteKind, r, frame, flip, c1, c2) {
  const key = 'en_' + type + '_' + Math.round(r) + '_' + frame + (flip ? 'f' : '');
  const S = r * 4;
  return sprite(key, S, S, S / 2, S / 2, (g) => {
    if (flip) g.scale(-1, 1);
    (ENEMY_DRAW[spriteKind] || ENEMY_DRAW.slime)(g, r, frame, c1, c2);
  });
}

// ------------------------------------------------------------
// ボス
// ------------------------------------------------------------
const BOSS_DRAW = {
  kingslime(g, r, f, c1, c2) {
    ENEMY_DRAW.slime(g, r, f, c1, c2);
    poly(g, [-r * 0.5, -r * 0.85, -r * 0.55, -r * 1.35, -r * 0.25, -r * 1.05, 0, -r * 1.45, r * 0.25, -r * 1.05, r * 0.55, -r * 1.35, r * 0.5, -r * 0.85], '#ffd34f', OUT, 1.5);
    ell(g, 0, -r * 1.15, r * 0.08, r * 0.08, '#ff3d6e');
  },
  wolfking(g, r, f, c1, c2) {
    ENEMY_DRAW.wolf(g, r, f, c1, c2);
    for (let i = 0; i < 5; i++) poly(g, [-r * 0.4 + i * r * 0.2, -r * 0.35, -r * 0.3 + i * r * 0.2, -r * (0.85 + (i % 2) * 0.2), -r * 0.2 + i * r * 0.2, -r * 0.35], '#e0f8ff', OUT, 0.8);
  },
  witch(g, r, f, c1, c2) {
    g.beginPath(); g.moveTo(-r * 0.9, r * 0.9); g.quadraticCurveTo(-r * 0.6, 0, -r * 0.35, -r * 0.2); g.lineTo(r * 0.35, -r * 0.2); g.quadraticCurveTo(r * 0.6, 0, r * 0.9, r * 0.9);
    g.quadraticCurveTo(0, r * 0.7, -r * 0.9, r * 0.9); g.fillStyle = radial(g, 0, r * 0.3, r, shade(c1, 0.3), c1); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.4; g.stroke();
    g.strokeStyle = c2; g.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-r * 0.7 + i * r * 0.35, r * 0.85); g.quadraticCurveTo(-r * 0.6 + i * r * 0.35, r * 0.3, -r * 0.4 + i * r * 0.3, 0); g.stroke(); }
    ell(g, 0, -r * 0.42, r * 0.32, r * 0.3, '#f4e0e8', OUT, 1.2);
    g.fillStyle = '#2a0a2a'; g.beginPath(); g.moveTo(-r * 0.35, -r * 0.45); g.quadraticCurveTo(-r * 0.5, 0, -r * 0.3, r * 0.2); g.lineTo(-r * 0.25, -r * 0.3); g.fill();
    ell(g, r * 0.05, -r * 0.42, r * 0.06, r * 0.07, c2); ell(g, r * 0.2, -r * 0.42, r * 0.06, r * 0.07, c2);
    poly(g, [-r * 0.7, -r * 0.6, r * 0.7, -r * 0.6, r * 0.15, -r * 0.75, r * 0.3, -r * 1.5, -r * 0.2, -r * 0.8], '#2a0a2a', OUT, 1.3);
    ell(g, r * 0.3, -r * 1.48, r * 0.08, r * 0.08, c2);
    g.strokeStyle = '#4a2a2a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(r * 0.7, r * 0.8); g.lineTo(r * 0.85, -r * 0.9); g.stroke();
    ell(g, r * 0.86, -r * 1.0, r * 0.14, r * 0.14, radial(g, r * 0.86, -r, r * 0.14, '#ffffff', c2));
  },
  treeking(g, r, f, c1, c2) {
    for (const [x, y, s] of [[-0.75, -1.05, 0.55], [0, -1.3, 0.7], [0.75, -1.05, 0.55], [-0.4, -0.75, 0.5], [0.4, -0.75, 0.5]]) ell(g, r * x, r * y, r * s, r * s * 0.85, radial(g, r * x, r * y, r * s, shade(c2, 0.35), shade(c2, -0.1)), OUT, 1.3);
    g.beginPath(); g.moveTo(-r * 0.6, r * 0.95); g.quadraticCurveTo(-r * 0.5, -r * 0.2, -r * 0.45, -r * 0.6); g.lineTo(r * 0.45, -r * 0.6); g.quadraticCurveTo(r * 0.5, -r * 0.2, r * 0.6, r * 0.95); g.closePath();
    g.fillStyle = radial(g, 0, 0, r, shade(c1, 0.25), c1); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.5; g.stroke();
    g.strokeStyle = shade(c1, -0.4); g.lineWidth = 1.3;
    for (const x of [-0.35, -0.1, 0.15, 0.35]) { g.beginPath(); g.moveTo(r * x, -r * 0.5); g.quadraticCurveTo(r * x + r * 0.05, r * 0.2, r * x - r * 0.03, r * 0.9); g.stroke(); }
    ell(g, -r * 0.2, -r * 0.15, r * 0.1, r * 0.13, '#ffe14d', OUT, 1); ell(g, r * 0.2, -r * 0.15, r * 0.1, r * 0.13, '#ffe14d', OUT, 1);
    g.fillStyle = '#1a0a05'; g.beginPath(); g.ellipse(0, r * 0.2, r * 0.2, r * 0.1 + f * 0.6, 0, 0, Math.PI * 2); g.fill();
    for (let i = -2; i <= 2; i++) { g.strokeStyle = shade(c1, -0.2); g.lineWidth = 3; g.beginPath(); g.moveTo(r * i * 0.25, r * 0.9); g.quadraticCurveTo(r * i * 0.5, r * 1.0, r * i * 0.6, r * 1.1); g.stroke(); }
    poly(g, [-r * 0.35, -r * 0.62, -r * 0.4, -r * 0.95, -r * 0.15, -r * 0.75, 0, -r * 1.05, r * 0.15, -r * 0.75, r * 0.4, -r * 0.95, r * 0.35, -r * 0.62], '#ffd34f', OUT, 1.2);
  },
  mimic(g, r, f, c1, c2) {
    const open = [0.15, 0.35, 0.5, 0.3][f];
    rr(g, -r * 0.9, -r * 0.1, r * 1.8, r * 0.9, r * 0.12, radial(g, 0, r * 0.3, r, shade(c1, 0.2), shade(c1, -0.2)), OUT, 1.5);
    g.fillStyle = '#4a0a0a'; g.fillRect(-r * 0.85, -r * 0.12 - r * open, r * 1.7, r * open + r * 0.05);
    g.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { poly(g, [-r * 0.8 + i * r * 0.25, -r * 0.1, -r * 0.7 + i * r * 0.25, -r * 0.3, -r * 0.6 + i * r * 0.25, -r * 0.1], '#fff'); }
    g.save(); g.translate(0, -r * 0.1 - r * open); g.rotate(-open * 0.3);
    rr(g, -r * 0.9, -r * 0.55, r * 1.8, r * 0.55, r * 0.15, radial(g, 0, -r * 0.3, r, shade(c1, 0.35), c1), OUT, 1.5);
    g.fillStyle = c2; g.fillRect(-r * 0.9, -r * 0.35, r * 1.8, r * 0.1);
    for (let i = 0; i < 7; i++) poly(g, [-r * 0.8 + i * r * 0.25, 0, -r * 0.7 + i * r * 0.25, r * 0.18, -r * 0.6 + i * r * 0.25, 0], '#fff');
    ell(g, -r * 0.3, -r * 0.35, r * 0.1, r * 0.08, '#ff1f3d'); ell(g, r * 0.3, -r * 0.35, r * 0.1, r * 0.08, '#ff1f3d');
    g.restore();
    g.fillStyle = c2; g.fillRect(-r * 0.9, r * 0.25, r * 1.8, r * 0.1); rr(g, -r * 0.12, r * 0.15, r * 0.24, r * 0.3, 2, '#ffd34f', OUT, 1);
    g.fillStyle = '#d84a6a'; g.beginPath(); g.moveTo(-r * 0.15, -r * 0.1); g.quadraticCurveTo(r * 0.1, r * 0.4 + open * r, r * 0.3, r * 0.1 + open * r * 0.5); g.quadraticCurveTo(r * 0.1, r * 0.1, r * 0.15, -r * 0.1); g.fill();
  },
};
export function bossSprite(kind, r, frame, flip, c1, c2) {
  const key = 'bs_' + kind + '_' + frame + (flip ? 'f' : '');
  const S = r * 3.6;
  return sprite(key, S, S, S / 2, S / 2, (g) => { if (flip) g.scale(-1, 1); (BOSS_DRAW[kind] || ENEMY_DRAW.slime)(g, r, frame, c1, c2); });
}

// ------------------------------------------------------------
// 召喚体・弾・ドロップ
// ------------------------------------------------------------
export function allySprite(kind, color, frame, flip, big) {
  const key = 'al_' + kind + '_' + color + '_' + frame + (flip ? 'f' : '') + (big ? 'b' : '');
  return sprite(key, 48, 48, 24, 30, (g) => {
    if (flip) g.scale(-1, 1);
    const s = big ? 1.3 : 1;
    g.scale(s, s);
    if (kind === 'skeleton') ENEMY_DRAW.skeleton(g, 11, frame, '#e8f0e0', '#3a5a3a');
    else {
      const wing = [0, 0.5, 1, 0.5][frame];
      g.fillStyle = rgba('#ffffff', 0.7);
      for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 9, -4 - wing * 2, 8, 4, sx * (0.5 + wing * 0.3), 0, Math.PI * 2); g.fill(); }
      ell(g, 0, 0, 8, 8, radial(g, 0, 0, 9, '#ffffff', color), OUT, 1);
      ell(g, 2, -1, 1.3, 1.8, '#1a1a3a'); ell(g, 5.5, -1, 1.2, 1.7, '#1a1a3a');
      if (kind === 'spirit') { g.strokeStyle = '#fff3b0'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, -11, 5, 1.6, 0, 0, Math.PI * 2); g.stroke(); }
    }
  });
}

export function projSprite(kind, color) {
  const key = 'pj_' + kind + '_' + color;
  switch (kind) {
    case 'dagger': return sprite(key, 30, 12, 15, 6, (g) => { poly(g, [12, 0, 2, -3, -6, -2, -6, 2, 2, 3], '#e8e4ff', OUT, 1); rr(g, -12, -1.5, 7, 3, 1, color); });
    case 'arrow': return sprite(key, 36, 10, 18, 5, (g) => { g.strokeStyle = '#d8c8a8'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-14, 0); g.lineTo(10, 0); g.stroke(); poly(g, [16, 0, 9, -3.5, 9, 3.5], '#e8eef8', OUT, 0.8); poly(g, [-14, 0, -18, -4, -11, 0, -18, 4], color); });
    case 'icelance': return sprite(key, 44, 16, 22, 8, (g) => { poly(g, [20, 0, 4, -6, -18, -2, -20, 0, -18, 2, 4, 6], radial(g, 4, 0, 18, '#ffffff', color), OUT, 1); g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.moveTo(-14, 0); g.lineTo(14, 0); g.stroke(); });
    case 'axe': return sprite(key, 40, 40, 20, 20, (g) => { g.strokeStyle = '#6b4a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, -12); g.stroke(); g.beginPath(); g.moveTo(0, -12); g.quadraticCurveTo(16, -18, 15, 2); g.quadraticCurveTo(8, -4, 0, -2); g.closePath(); g.fillStyle = '#e8eef8'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.2; g.stroke(); g.beginPath(); g.moveTo(0, -12); g.quadraticCurveTo(-16, -18, -15, 2); g.quadraticCurveTo(-8, -4, 0, -2); g.closePath(); g.fillStyle = '#d0d8e8'; g.fill(); g.stroke(); ell(g, 0, -7, 2, 2, color); });
    case 'skull': return sprite(key, 30, 30, 15, 15, (g) => { ell(g, 0, 0, 12, 12, rgba(color, 0.35)); ell(g, 0, -1, 7.5, 7, '#f0f0e0', OUT, 1); rr(g, -4, 4, 8, 4, 1.5, '#e0e0d0', OUT, 0.8); ell(g, -2.6, -1, 2, 2.3, color); ell(g, 2.6, -1, 2, 2.3, color); });
    case 'demonblade': return sprite(key, 44, 44, 22, 22, (g) => { g.rotate(Math.PI / 4); poly(g, [0, -19, 3.5, -14, 3, 10, 0, 13, -3, 10, -3.5, -14], radial(g, 0, -4, 16, '#ffffff', color), OUT, 1.1); rr(g, -7, 9, 14, 3, 1, '#2a1a3a', OUT, 0.8); rr(g, -1.5, 11, 3, 6, 1, '#4a2a5a'); });
    case 'swordwave': return sprite(key, 50, 50, 25, 25, (g) => { g.beginPath(); g.arc(-6, 0, 20, -1.1, 1.1); g.arc(-14, 0, 16, 1.0, -1.0, true); g.closePath(); g.fillStyle = radial(g, 6, 0, 18, '#ffffff', rgba(color, 0.6)); g.fill(); });
    case 'orb': return sprite(key, 32, 32, 16, 16, (g) => { ell(g, 0, 0, 14, 14, rgba(color, 0.25)); ell(g, 0, 0, 8, 8, radial(g, 0, 0, 9, '#ffffff', color)); });
    case 'coin': return sprite(key, 20, 20, 10, 10, (g) => { ell(g, 0, 0, 7, 7, radial(g, 0, 0, 8, '#fff6b0', '#c08a2a'), OUT, 1); g.fillStyle = '#8a5a1a'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('¥', 0, 0.5); });
    case 'ebullet': return sprite(key, 24, 24, 12, 12, (g) => { ell(g, 0, 0, 10, 10, rgba(color, 0.35)); ell(g, 0, 0, 6.5, 6.5, radial(g, 0, 0, 7, '#ffffff', color), 'rgba(40,0,10,0.6)', 1); });
    case 'earrow': return sprite(key, 26, 8, 13, 4, (g) => { g.strokeStyle = '#c8b898'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-10, 0); g.lineTo(8, 0); g.stroke(); poly(g, [12, 0, 6, -3, 6, 3], '#ff5a5a', OUT, 0.8); });
    default: return sprite(key, 24, 24, 12, 12, (g) => { ell(g, 0, 0, 8, 8, radial(g, 0, 0, 9, '#ffffff', color)); });
  }
}

const GEM_COLORS = [['#7ad8ff', '#1a6bd8'], ['#7aff9a', '#1aa84a'], ['#ff7a8a', '#d81a3a'], ['#d8a0ff', '#7a1ad8'], ['#fff0a0', '#d8a01a']];
export function gemTier(v) { return v >= 100 ? 4 : v >= 20 ? 3 : v >= 5 ? 2 : v >= 2 ? 1 : 0; }
export function pickupSprite(type, tier = 0) {
  const key = 'pk_' + type + '_' + tier;
  switch (type) {
    case 'xp': {
      const [c1, c2] = GEM_COLORS[tier];
      const s = 5 + tier * 1.2;
      return sprite(key, 24, 24, 12, 12, (g) => { poly(g, [0, -s * 1.3, s, 0, 0, s * 1.3, -s, 0], radial(g, 0, 0, s * 1.3, '#ffffff', c2), OUT, 0.9); poly(g, [0, -s * 1.3, s * 0.35, 0, 0, s * 0.4, -s * 0.5, 0], rgba(c1, 0.8)); });
    }
    case 'gold': return sprite(key, 22, 22, 11, 11, (g) => { ell(g, 0, 0, 7, 7, radial(g, 0, 0, 8, '#fff6b0', '#d89a1a'), OUT, 1); ell(g, -2, -2, 2, 1.4, 'rgba(255,255,255,0.8)'); });
    case 'diamond': return sprite(key, 28, 28, 14, 14, (g) => { poly(g, [-9, -3, -5, -8, 5, -8, 9, -3, 0, 9], radial(g, 0, -2, 11, '#ffffff', '#2ad8ff'), '#0a3a5a', 1.1); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-9, -3); g.lineTo(9, -3); g.moveTo(-3, -8); g.lineTo(0, 9); g.lineTo(3, -8); g.stroke(); });
    case 'heal': return sprite(key, 26, 26, 13, 13, (g) => { ell(g, 0, 2, 8, 7.5, radial(g, 0, 0, 9, '#ff9aa8', '#d81a4a'), OUT, 1); g.fillStyle = '#3aa84a'; g.beginPath(); g.ellipse(3, -6, 4, 2, -0.5, 0, Math.PI * 2); g.fill(); ell(g, -3, -1, 2, 1.5, 'rgba(255,255,255,0.7)'); });
    case 'magnet': return sprite(key, 26, 26, 13, 13, (g) => { g.strokeStyle = '#ff3b3b'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 7, Math.PI, 0); g.stroke(); g.strokeStyle = '#d8d8e8'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(-7, 6); g.moveTo(7, 0); g.lineTo(7, 6); g.stroke(); });
    case 'bomb': return sprite(key, 26, 26, 13, 13, (g) => { ell(g, 0, 2, 8, 8, radial(g, 0, 0, 9, '#fff7a0', '#d8a01a'), OUT, 1); poly(g, [-2, -2, 2, -2, -1, 3, 3, 3, -3, 9, -1, 4, -4, 4], '#ffffff'); });
    case 'chest': return sprite(key, 40, 36, 20, 20, (g) => {
      const c = tier > 1 ? '#7a2ad8' : '#a8641a', t = tier > 1 ? '#ff6bff' : '#ffd34f';
      rr(g, -14, -6, 28, 18, 3, radial(g, 0, 0, 16, shade(c, 0.3), c), OUT, 1.3);
      rr(g, -15, -14, 30, 10, 4, shade(c, 0.15), OUT, 1.3);
      g.fillStyle = t; g.fillRect(-15, -6, 30, 3); g.fillRect(-2, -14, 4, 26);
      rr(g, -3.5, -5, 7, 7, 1.5, t, OUT, 1);
    });
    default: return sprite(key, 20, 20, 10, 10, (g) => ell(g, 0, 0, 6, 6, '#fff'));
  }
}

// ------------------------------------------------------------
// UI 用の大きな肖像（data URL キャッシュ）
// ------------------------------------------------------------
const portraitCache = new Map();
export function portraitURL(id, look, size = 128, aura = null, opts = {}) {
  const k = id + '_' + size + (aura || '') + (opts.silhouette ? 's' : '');
  if (portraitCache.has(k)) return portraitCache.get(k);
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (aura) {
    const gr = g.createRadialGradient(size / 2, size * 0.55, 2, size / 2, size * 0.55, size * 0.5);
    gr.addColorStop(0, rgba(aura, 0.55)); gr.addColorStop(1, rgba(aura, 0));
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
  }
  const s = size / 72;
  g.translate(size / 2 - 2 * s, size * 0.88);
  g.scale(s, s);
  drawChibi(g, look, { frame: 0 });
  if (opts.silhouette) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#0c0a18'; g.fillRect(0, 0, size, size);
  }
  const url = c.toDataURL();
  portraitCache.set(k, url);
  return url;
}

export function enemyIconURL(def, size = 64, boss = false) {
  const k = 'ei_' + def.name + size;
  if (portraitCache.has(k)) return portraitCache.get(k);
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.translate(size / 2, size / 2 + (boss ? size * 0.08 : 0));
  const r = boss ? size * 0.26 : size * 0.3;
  if (boss) (BOSS_DRAW[def.sprite] || ENEMY_DRAW.slime)(g, r, 0, def.c1, def.c2);
  else (ENEMY_DRAW[def.sprite] || ENEMY_DRAW.slime)(g, r, 0, def.c1, def.c2);
  const url = c.toDataURL();
  portraitCache.set(k, url);
  return url;
}

/** 装備アイコン */
export function equipIconURL(base, rarityColor, size = 64) {
  const k = 'eq_' + base.id + size;
  if (portraitCache.has(k)) return portraitCache.get(k);
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const s = size / 48;
  g.scale(s, s);
  const gr = g.createRadialGradient(24, 24, 2, 24, 24, 26);
  gr.addColorStop(0, rgba(rarityColor, 0.45)); gr.addColorStop(1, rgba(rarityColor, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 48, 48);
  g.translate(24, 26);
  const col = rarityColor;
  if (base.slot === 'weapon') {
    g.save(); g.translate(0, 12); g.rotate(0.75);
    const kind = { sword: 'sword', greatsword: 'greatsword', dagger: 'dagger', spear: 'spear', bow: 'bow', staff: 'staff', tome: 'tome', scythe: 'scythe', circle: 'circle' }[base.wtype];
    drawWeaponShape(g, kind, col, kind === 'tome' || kind === 'circle' ? 1.4 : 1.05);
    g.restore();
  } else if (base.slot === 'head') {
    g.beginPath(); g.arc(0, 4, 14, Math.PI, Math.PI * 2); g.lineTo(14, 10); g.lineTo(-14, 10); g.closePath(); g.fillStyle = radial(g, 0, -2, 16, '#ffffff', shade(col, -0.2)); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.3; g.stroke();
    g.fillStyle = shade(col, -0.4); g.fillRect(-14, 4, 28, 3);
    poly(g, [-4, -10, 0, -18, 4, -10], col, OUT, 1);
  } else if (base.slot === 'body') {
    poly(g, [-14, -12, -6, -14, 0, -9, 6, -14, 14, -12, 12, 14, -12, 14], radial(g, 0, 0, 18, '#ffffff', shade(col, -0.25)), OUT, 1.3);
    g.fillStyle = shade(col, -0.45); g.fillRect(-12, 4, 24, 3);
    ell(g, 0, -2, 3, 3, '#ffffff');
  } else if (base.slot === 'hands') {
    rr(g, -10, -12, 18, 20, 5, radial(g, 0, -2, 16, '#ffffff', shade(col, -0.2)), OUT, 1.3);
    rr(g, -12, 6, 22, 7, 2, shade(col, -0.4), OUT, 1.1);
    for (let i = 0; i < 3; i++) rr(g, -8 + i * 5, -16, 4, 7, 2, shade(col, 0.1), OUT, 0.9);
  } else if (base.slot === 'feet') {
    g.beginPath(); g.moveTo(-6, -14); g.lineTo(4, -14); g.lineTo(4, 4); g.lineTo(14, 8); g.lineTo(14, 13); g.lineTo(-6, 13); g.closePath();
    g.fillStyle = radial(g, 0, 0, 18, '#ffffff', shade(col, -0.25)); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.3; g.stroke();
    g.fillStyle = shade(col, -0.45); g.fillRect(-6, -6, 10, 3);
  } else {
    g.strokeStyle = shade(col, -0.1); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.stroke();
    poly(g, [0, -20, 6, -12, 0, -6, -6, -12], radial(g, 0, -13, 8, '#ffffff', col), OUT, 1.1);
  }
  const url = c.toDataURL();
  portraitCache.set(k, url);
  return url;
}
