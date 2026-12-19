// =============================================================
// 武器デザイン（全81種＋キャラ専用4種）
//   武器 ID ごとに個別に設計した形状を描く。色違いの使い回しはしない。
//   原点は握り（柄の上端）。刃先・穂先は -y 方向。単位はワールド座標。
//   同じ関数を、キャラクターの手持ち武器・装備アイコン・ガチャ演出で共用する。
// =============================================================
import { rgba } from '../core/util.js';

export const OUT = 'rgba(14,10,24,0.92)';
const TAU = Math.PI * 2;

// ------------------------------------------------------------
// 基本図形
// ------------------------------------------------------------
export function ell(g, x, y, rx, ry, fill, stroke, lw = 1.1) {
  g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
export function rr(g, x, y, w, h, r, fill, stroke, lw = 1.1) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
export function poly(g, pts, fill, stroke, lw = 1.1) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
export function radial(g, x, y, r, c1, c2) {
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  return gr;
}

// 素材 [中間, 光, 影]
const MAT = {
  rust: ['#8a7060', '#c0a890', '#4a3428'], iron: ['#8a909c', '#dde2ea', '#4e5462'], steel: ['#b4c0d4', '#ffffff', '#5e6c86'],
  silver: ['#d0d8e8', '#ffffff', '#7c86a0'], gold: ['#e0a820', '#fff4b8', '#7a4e08'], bronze: ['#b07438', '#f0c488', '#5a3412'],
  obsidian: ['#2c2236', '#7a6a92', '#08040e'], bone: ['#e4dcc4', '#ffffff', '#9a8a6e'], wood: ['#8a5a32', '#c08e5c', '#4a2e16'],
  darkwood: ['#4a3020', '#7a5a3a', '#1e120a'], crimson: ['#a01a2a', '#ff7a8a', '#3a0410'], ice: ['#9ae4ff', '#ffffff', '#3a90c8'],
  flame: ['#ff6a1a', '#fff0a0', '#a01a00'], holy: ['#fff4d0', '#ffffff', '#d0a040'], void: ['#14081e', '#5a2a8a', '#000000'],
  astral: ['#2a3aa8', '#9ab0ff', '#0a0a3a'], jade: ['#3ab88a', '#c8ffe8', '#0a5a3a'], violet: ['#7a4ad8', '#e0c8ff', '#2a1060'],
  thunder: ['#ffd23a', '#ffffff', '#a07a00'], leather: ['#6a4428', '#9a6a40', '#3a2214'],
};
function matX(g, m, w) {
  const gr = g.createLinearGradient(-w, 0, w, 0);
  gr.addColorStop(0, m[2]); gr.addColorStop(0.38, m[1]); gr.addColorStop(0.55, m[0]); gr.addColorStop(1, m[2]);
  return gr;
}
function matY(g, m, y0, y1) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, m[1]); gr.addColorStop(0.5, m[0]); gr.addColorStop(1, m[2]);
  return gr;
}
function path(g, pts) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); }
function fs(g, fill, lw = 0.9) { g.fillStyle = fill; g.fill(); g.strokeStyle = OUT; g.lineWidth = lw; g.stroke(); }
function glowStroke(g, c, w, a) { g.save(); g.strokeStyle = rgba(c, a); g.lineWidth = w; g.stroke(); g.restore(); }
function aura(g, x, y, r, c, a = 0.55) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(c, a)); gr.addColorStop(1, rgba(c, 0));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function gem(g, x, y, r, c) { poly(g, [x, y - r, x + r * 0.85, y, x, y + r, x - r * 0.85, y], radial(g, x, y, r * 1.3, '#ffffff', c), OUT, 0.6); }
function orb(g, x, y, r, c) { ell(g, x, y, r, r, radial(g, x, y, r * 1.2, '#ffffff', c), OUT, 0.7); }
function star(g, x, y, r, c, n = 4, inner = 0.35) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, rr2 = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
  g.closePath(); g.fillStyle = c; g.fill();
}
function grip(g, len, col = '#4a2e1c', wrap = '#2a180c', w = 2.8) {
  rr(g, -w / 2, -0.5, w, len, 1, col, OUT, 0.7);
  g.strokeStyle = wrap; g.lineWidth = 0.6;
  for (let y = 1; y < len - 1; y += 2) { g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y + 1.2); g.stroke(); }
}
function shaft(g, y0, y1, col, w = 2.4) {
  g.beginPath(); g.moveTo(0, y0); g.lineTo(0, y1);
  g.strokeStyle = OUT; g.lineWidth = w + 1.4; g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.stroke();
}
function chain(g, x0, y0, x1, y1, n, c = '#9aa0b0') {
  for (let i = 0; i <= n; i++) { const t = i / n; ell(g, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 1.2, 0.8, null, c, 0.8); }
}
function blade(g, pts, m, w, glow) {
  path(g, pts);
  if (glow) glowStroke(g, glow[0], glow[1], glow[2]);
  fs(g, matX(g, MAT[m] || m, w));
}

// ------------------------------------------------------------
// 片手剣
// ------------------------------------------------------------
const SWORD = [
  (g) => { // 錆びた剣：刃こぼれ・錆
    // 先が折れた刃：ギザギザの破断面・刃こぼれ
    blade(g, [-3, -24, -1.6, -27, 0, -24.5, 1.2, -28.5, 3, -25, 3, -19, 2, -18, 3, -16, 3, -4, -3, -4, -3, -12, -1.8, -13, -3, -14.5], 'rust', 3);
    g.fillStyle = 'rgba(120,60,20,0.6)'; for (const [x, y, r] of [[0.8, -9, 1.3], [-1, -16, 1], [1, -22, 0.9], [-1.6, -7, 0.7]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    // 折れた切っ先が鍔の横に刺さる代わりに、曲がった鍔
    path(g, [-7, -2.4, -6.4, -5.2, 0, -4.6, 6, -6.4, 7.2, -3.8, 0, -2.4]); fs(g, matY(g, MAT.rust, -6.4, -2.4), 0.7);
    // ぼろ布を巻いた柄
    rr(g, -1.8, -2.5, 3.6, 10, 1, '#c8b890', OUT, 0.7);
    g.strokeStyle = 'rgba(90,70,40,0.8)'; g.lineWidth = 0.7; for (let y = -1.5; y < 7; y += 1.8) { g.beginPath(); g.moveTo(-1.8, y); g.lineTo(1.8, y + 1.4); g.stroke(); }
    g.beginPath(); g.moveTo(1.6, 6); g.quadraticCurveTo(5, 9, 3.6, 13); g.strokeStyle = OUT; g.lineWidth = 2; g.stroke(); g.strokeStyle = '#c8b890'; g.lineWidth = 1; g.stroke();
  },
  (g) => { // 鋼のロングソード：樋・下向きの鍔・八角の柄頭
    blade(g, [0, -40, 2.7, -35, 2.7, -5, -2.7, -5, -2.7, -35], 'steel', 2.7);
    g.strokeStyle = 'rgba(70,90,130,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -33); g.lineTo(0, -7); g.stroke();
    path(g, [-8, -3, -7, -5.5, 7, -5.5, 8, -3, 5, -4, -5, -4]); fs(g, matY(g, MAT.steel, -6, -3), 0.7);
    grip(g, 8, '#3a2a40', '#1a1020'); poly(g, [-1.8, 8, 1.8, 8, 2.4, 9.6, 1.8, 11.2, -1.8, 11.2, -2.4, 9.6], MAT.steel[0], OUT, 0.6);
  },
  (g) => { // 騎士団の長剣：幅広の刃・盾の紋章・房飾り
    blade(g, [0, -40, 3.6, -34, 3.4, -6, -3.4, -6, -3.6, -34], 'silver', 3.6);
    g.fillStyle = 'rgba(60,80,140,0.55)'; g.fillRect(-0.8, -32, 1.6, 24);
    rr(g, -11, -7, 22, 2.8, 1.2, matY(g, MAT.gold, -7, -4), OUT, 0.7);
    ell(g, -11, -5.6, 1.6, 1.6, MAT.gold[0], OUT, 0.6); ell(g, 11, -5.6, 1.6, 1.6, MAT.gold[0], OUT, 0.6);
    path(g, [-3, -8, 3, -8, 3, -4, 0, -1, -3, -4]); fs(g, '#2a4aa8', 0.7); g.fillStyle = '#ffd34f'; g.fillRect(-0.5, -7.5, 1, 5);
    grip(g, 8, '#1a2a5a', '#0a1430'); ell(g, 0, 8.6, 2.2, 2.2, MAT.gold[0], OUT, 0.6);
    g.strokeStyle = '#3a5ad8'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 10.5); g.quadraticCurveTo(-3, 14, -1.5, 17); g.stroke();
  },
  (g) => { // 星鋼剣ステラ：星形の透かし・星の鍔
    aura(g, 0, -22, 16, '#fff0a0', 0.25);
    blade(g, [0, -42, 3.2, -36, 3, -6, -3, -6, -3.2, -36], 'silver', 3.2, ['#fff0a0', 4, 0.35]);
    for (const y of [-31, -22, -13]) star(g, 0, y, 2.4, '#1a1a3a', 5, 0.45);
    for (const y of [-31, -22, -13]) star(g, 0, y, 1.4, '#ffe680', 5, 0.45);
    star(g, 0, -5, 8, '#ffd34f', 4, 0.32); star(g, 0, -5, 5, '#fff8d0', 4, 0.32);
    grip(g, 8, '#2a2a5a', '#ffd34f'); star(g, 0, 9.5, 3.4, '#ffd34f', 5, 0.45);
    star(g, 0, -42, 4, 'rgba(255,255,255,0.95)', 4, 0.2);
  },
  (g) => { // 煌焔剣フランベル：波打つ刃・炎の鍔・溶けた亀裂
    aura(g, 0, -22, 18, '#ff6a1a', 0.35);
    const pts = [0, -44];
    for (let i = 0; i <= 8; i++) pts.push(3 + Math.sin(i * 1.3) * 1.4, -38 + i * 4.2);
    for (let i = 8; i >= 0; i--) pts.push(-3 + Math.sin(i * 1.3 + 1.2) * 1.4, -38 + i * 4.2);
    blade(g, pts, 'flame', 4, ['#ff8a2a', 5, 0.45]);
    g.strokeStyle = '#fff3a0'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(0, -36); g.lineTo(0.8, -28); g.lineTo(-0.6, -20); g.lineTo(0.6, -12); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -4); g.quadraticCurveTo(s * 9, -3, s * 10, -11); g.quadraticCurveTo(s * 7, -7, s * 2.5, -8); g.closePath(); fs(g, matY(g, MAT.flame, -12, -2), 0.7); }
    grip(g, 8, '#3a1008', '#ff6a1a'); ell(g, 0, 8.6, 2.4, 2.4, radial(g, 0, 8.6, 2.6, '#fff0a0', '#ff4a0a'), OUT, 0.6);
  },
  (g) => { // 天魔剣ディアボロス：棘の刃・目玉の鍔・蝙蝠翼
    aura(g, 0, -20, 18, '#ff1f3d', 0.3);
    blade(g, [0, -44, 3, -38, 5, -36, 3.2, -32, 5.4, -27, 3.4, -24, 5.4, -18, 3.4, -15, 4, -6, -3.6, -6, -3, -14, -4.6, -17, -3, -22, -4.6, -26, -3, -30, -4.4, -34, -3, -38], 'obsidian', 4.5, ['#ff1f3d', 4, 0.5]);
    g.strokeStyle = '#ff2a4a'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -38); g.lineTo(-0.8, -28); g.lineTo(0.6, -20); g.lineTo(-0.4, -9); g.stroke();
    for (const s of [-1, 1]) { path(g, [s * 2, -6, s * 7, -11, s * 9, -8, s * 12, -10, s * 11, -5, s * 8, -4, s * 2, -3]); fs(g, '#2a0a18', 0.7); }
    ell(g, 0, -5.4, 3.4, 2.4, '#ffe8e8', OUT, 0.7); ell(g, 0, -5.4, 1.4, 2.2, '#ff1f3d'); ell(g, 0, -5.4, 0.5, 1.6, '#000');
    grip(g, 8, '#2a0a18', '#8a1a2a');
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 1.2, 8); g.quadraticCurveTo(s * 5, 9, s * 4, 13); g.quadraticCurveTo(s * 3.4, 10.5, 0, 10); g.closePath(); fs(g, '#4a3a4a', 0.6); }
  },
  (g) => { // 星界剣オリオンブレード：分離して浮遊する刃・三つ星
    aura(g, 0, -24, 22, '#3df5ff', 0.25);
    const seg = [[-46, -36], [-33, -22], [-19, -7]];
    seg.forEach(([a, b], i) => { blade(g, i === 0 ? [0, a, 3.2, a + 5, 3, b, -3, b, -3.2, a + 5] : [3.2, a, 3, b, -3, b, -3.2, a], 'astral', 3.2, ['#3df5ff', 3, 0.5]); });
    g.strokeStyle = 'rgba(160,240,255,0.8)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -40); g.lineTo(-2, -28); g.lineTo(1.5, -14); g.stroke();
    for (const [x, y] of [[0, -40], [-2, -28], [1.5, -14]]) star(g, x, y, 1.8, '#ffffff', 4, 0.3);
    g.strokeStyle = rgba('#3df5ff', 0.9); g.lineWidth = 1; g.beginPath(); g.ellipse(0, -4, 10, 3, 0, 0, TAU); g.stroke();
    rr(g, -5, -5.5, 10, 2.4, 1, matY(g, MAT.silver, -5.5, -3), OUT, 0.7); gem(g, 0, -4.3, 2, '#3df5ff');
    grip(g, 8, '#0a0a3a', '#3df5ff'); orb(g, 0, 9.2, 2.2, '#3df5ff');
  },
  (g) => { // 創世剣ジェネシス：翼の鍔・光輪・光の芯
    aura(g, 0, -22, 24, '#fff0a0', 0.4);
    g.strokeStyle = rgba('#ffd700', 0.9); g.lineWidth = 1.4; g.beginPath(); g.arc(0, -6, 9, 0, TAU); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; star(g, Math.cos(a) * 9, -6 + Math.sin(a) * 9, 1.4, '#ffd700', 4, 0.3); }
    blade(g, [0, -48, 3.6, -41, 3.4, -7, -3.4, -7, -3.6, -41], 'holy', 3.6, ['#fff6c0', 5, 0.5]);
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(-0.7, -42, 1.4, 33);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(s * 2, -7); g.quadraticCurveTo(s * (8 + i * 3), -10 - i * 3, s * (12 + i * 2.5), -6 - i * 4); g.quadraticCurveTo(s * (7 + i * 2), -6 - i, s * 2, -4); g.closePath(); fs(g, i % 2 ? '#fffaf0' : '#ffffff', 0.5); }
    grip(g, 8, '#f0e0b0', '#d0a040'); poly(g, [-3, 8, -3, 11, -1.5, 9.6, 0, 12, 1.5, 9.6, 3, 11, 3, 8], MAT.gold[0], OUT, 0.6);
  },
  (g) => { // 終焉剣ラグナ・ゼロ：次元の裂け目の刃・欠けた破片
    aura(g, 0, -24, 24, '#ff1f3d', 0.3);
    const p1 = [0.5, -50, 4.2, -40, 2.4, -36, 4.6, -28, 1.8, -24, 4, -14, 2.2, -7, -3.6, -7, -2, -15, -4.4, -21, -2, -27, -4.2, -36, -1.6, -41];
    path(g, p1); glowStroke(g, '#ff1f3d', 4, 0.7); fs(g, '#000000', 1);
    g.save(); path(g, p1); g.clip(); g.fillStyle = 'rgba(255,255,255,0.9)'; for (let i = 0; i < 9; i++) g.fillRect(-3 + ((i * 37) % 7), -46 + i * 4.6, 0.8, 0.8); g.restore();
    for (const [x, y, r] of [[7, -44, 0.5], [-7, -34, -0.6], [8, -24, 0.9]]) { g.save(); g.translate(x, y); g.rotate(r); poly(g, [0, -3, 1.6, 0, 0, 2.6, -1.4, 0], '#000', '#ff1f3d', 0.8); g.restore(); }
    path(g, [-9, -6, -4, -8, 6, -7.5, 4, -4, -6, -4]); fs(g, '#1a0a10', 0.7);
    g.strokeStyle = '#ff1f3d'; g.lineWidth = 0.8; g.beginPath(); g.arc(0, -6, 6, -2.6, -0.4); g.stroke(); g.beginPath(); g.arc(0, -6, 6, 0.2, 1.2); g.stroke();
    grip(g, 8, '#0a0408', '#ff1f3d'); poly(g, [0, 8.5, 2.6, 11, 0, 14, -1.6, 11], '#ff1f3d', OUT, 0.6);
  },
];

// ------------------------------------------------------------
// 大剣
// ------------------------------------------------------------
const GREATSWORD = [
  (g) => { // 木こりの大剣：四角い先端の鉈
    blade(g, [-3.6, -8, -3.6, -38, -1, -42, 9.5, -44, 8.5, -30, 4, -8], 'iron', 7);
    g.fillStyle = 'rgba(80,50,30,0.45)'; path(g, [-3.6, -8, -3.6, -38, -1, -42, -0.6, -8]); g.fill();
    ell(g, 4.5, -37, 1.8, 1.8, '#1a1424', OUT, 0.5);
    rr(g, -6, -9, 12, 3, 1, matY(g, MAT.iron, -9, -6), OUT, 0.8);
    grip(g, 12, '#8a5a32', '#c8a070', 3.2); ell(g, 0, 12.5, 2, 2, '#8a5a32', OUT, 0.6);
    g.strokeStyle = '#c8a070'; g.lineWidth = 0.8; for (let y = 1; y < 11; y += 2.5) { g.beginPath(); g.moveTo(-1.6, y); g.lineTo(1.6, y); g.stroke(); }
  },
  (g) => { // 鉄塊の大剣：極厚の鉄板・鋲
    blade(g, [-7.5, -44, 3, -50, 7.5, -46, 7.5, -9, -7.5, -9], 'iron', 7.5);
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.8; g.strokeRect(-5, -42, 10, 30);
    for (const y of [-38, -28, -18]) { ell(g, -5, y, 1.1, 1.1, '#5a606a', OUT, 0.4); ell(g, 5, y, 1.1, 1.1, '#5a606a', OUT, 0.4); }
    rr(g, -10.5, -11, 21, 5, 1, matY(g, MAT.iron, -11, -6), OUT, 0.8);
    grip(g, 13, '#3a3a3a', '#1a1a1a', 3.4); rr(g, -2.6, 12, 5.2, 3, 1, MAT.iron[0], OUT, 0.6);
  },
  (g) => { // 戦士の両手剣：ツヴァイヘンダー（返し付き）
    blade(g, [0, -54, 3.4, -48, 3.2, -15, -3.2, -15, -3.4, -48], 'steel', 3.4);
    path(g, [-2.4, -15, 2.4, -15, 2.4, -8, -2.4, -8]); fs(g, '#5a3a2a', 0.7);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 3, -16); g.quadraticCurveTo(s * 7, -16, s * 6, -20); g.lineTo(s * 4.4, -18.5); g.closePath(); fs(g, MAT.steel[0], 0.6); }
    path(g, [-12, -8, -10, -6, 10, -6, 12, -8, 9, -5.5, -9, -5.5]); fs(g, matY(g, MAT.steel, -8, -5));
    rr(g, -12, -8.5, 24, 2.6, 1, matY(g, MAT.steel, -8.5, -6), OUT, 0.7);
    grip(g, 15, '#2a1a10', '#6a4a2a', 3); ell(g, 0, 15.6, 2.4, 2.4, MAT.steel[0], OUT, 0.6);
  },
  (g) => { // 巨人殺しの大剣：鋸状の背・刻み
    aura(g, 0, -28, 20, '#5fe38f', 0.2);
    const pts = [2, -56, 6.5, -50, 6, -10, -5, -10];
    for (let i = 0; i < 10; i++) pts.push(i % 2 ? -5 : -8, -14 - i * 4);
    pts.push(-5.5, -52);
    blade(g, pts, 'steel', 6.5, ['#5fe38f', 4, 0.35]);
    g.strokeStyle = '#2a8a4a'; g.lineWidth = 1; g.beginPath(); g.moveTo(1, -50); g.lineTo(1, -14); g.stroke();
    for (const y of [-44, -34, -24]) gem(g, 1, y, 1.4, '#5fe38f');
    rr(g, -11, -11, 22, 3.6, 1.2, matY(g, MAT.bronze, -11, -7), OUT, 0.8);
    grip(g, 14, '#2a3a1a', '#5fe38f', 3.2); ell(g, 0, 15, 2.6, 2.6, MAT.bronze[0], OUT, 0.6);
  },
  (g) => { // 紅蓮大剣ヴォルカニカ：黒曜石と溶岩の亀裂
    aura(g, 0, -28, 22, '#ff5a1a', 0.4);
    blade(g, [0, -56, 5, -52, 7, -44, 5, -38, 7.4, -30, 5.4, -22, 6.6, -12, -6.6, -12, -5, -20, -7, -28, -5, -36, -7, -44, -4.6, -50], 'obsidian', 7, ['#ff5a1a', 5, 0.55]);
    g.strokeStyle = '#ffb030'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, -50); g.lineTo(-2, -42); g.lineTo(1.6, -34); g.lineTo(-1, -26); g.lineTo(2, -18); g.moveTo(-2, -42); g.lineTo(-4.5, -38); g.moveTo(1.6, -34); g.lineTo(4.5, -31); g.stroke();
    g.strokeStyle = '#fff0a0'; g.lineWidth = 0.5; g.stroke();
    path(g, [-11, -12, -7, -16, 7, -16, 11, -12, 6, -10, -6, -10]); fs(g, matY(g, MAT.obsidian, -16, -10));
    ell(g, 0, -13, 2.6, 2.6, radial(g, 0, -13, 3, '#fff0a0', '#ff3a0a'), OUT, 0.6);
    grip(g, 14, '#1a0804', '#ff5a1a', 3.2); poly(g, [-2.6, 14, 2.6, 14, 0, 19], '#2a1a1a', OUT, 0.6);
  },
  (g) => { // 覇王剣カイザーエッジ：王冠の鍔・紋章・金象嵌・赤布
    aura(g, 0, -30, 20, '#ffcf3f', 0.25);
    blade(g, [0, -58, 5.4, -50, 5, -13, -5, -13, -5.4, -50], 'silver', 5.4, ['#ffcf3f', 4, 0.35]);
    g.strokeStyle = '#d8a01a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-2.6, -48); g.lineTo(-2.6, -16); g.moveTo(2.6, -48); g.lineTo(2.6, -16); g.stroke();
    path(g, [0, -42, 2, -38, 0, -34, -2, -38]); fs(g, '#d81a3a', 0.6);
    poly(g, [-13, -9, -13, -17, -8, -13, -4, -19, 0, -14, 4, -19, 8, -13, 13, -17, 13, -9], matY(g, MAT.gold, -19, -9), OUT, 0.9);
    gem(g, 0, -11.5, 2.4, '#d81a3a');
    g.beginPath(); g.moveTo(3, -9); g.quadraticCurveTo(9, -4, 6, 6); g.lineTo(3, 3); g.lineTo(1, 7); g.quadraticCurveTo(3, -2, 1, -9); g.closePath(); fs(g, '#b81a2a', 0.6);
    grip(g, 14, '#5a0a14', '#ffcf3f', 3.2); ell(g, 0, 15, 2.6, 2.6, MAT.gold[0], OUT, 0.6);
  },
  (g) => { // 星砕きの大剣：星核を宿した隕鉄・周回する岩片
    aura(g, 0, -40, 22, '#ffe680', 0.35);
    blade(g, [0, -56, 6, -50, 7, -40, 6, -14, -6, -14, -7, -40, -6, -50], 'iron', 7);
    g.fillStyle = 'rgba(40,40,60,0.4)'; for (const [x, y, r] of [[-3, -30, 1.6], [3, -22, 1.2], [-2, -18, 1], [3, -46, 1.2]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    aura(g, 0, -40, 7, '#ffffff', 0.9); star(g, 0, -40, 5, '#fff0a0', 4, 0.3);
    g.strokeStyle = rgba('#ffe680', 0.8); g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, -36, 14, 4, -0.3, 0, TAU); g.stroke();
    for (const [x, y] of [[13, -40], [-12, -32], [6, -31]]) poly(g, [x, y - 2, x + 2, y, x + 0.6, y + 2, x - 2, y + 1], '#6a6a7a', OUT, 0.5);
    rr(g, -10, -15, 20, 3.6, 1.4, matY(g, MAT.astral, -15, -11), OUT, 0.8);
    grip(g, 14, '#1a1a3a', '#ffe680', 3.2); star(g, 0, 15.5, 3.2, '#ffe680', 4, 0.35);
  },
  (g) => { // 原初大剣アルケー：多面結晶のモノリス・浮遊ルーン環
    aura(g, 0, -32, 24, '#9ae4ff', 0.35);
    path(g, [0, -60, 7, -50, 5, -38, 8, -26, 5, -14, -5, -14, -8, -26, -5, -38, -7, -50]); glowStroke(g, '#bfefff', 4, 0.5);
    g.fillStyle = 'rgba(160,230,255,0.75)'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.9; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(0, -60); g.lineTo(0, -14); g.moveTo(-7, -50); g.lineTo(0, -44); g.lineTo(7, -50); g.moveTo(-8, -26); g.lineTo(0, -32); g.lineTo(8, -26); g.moveTo(-5, -38); g.lineTo(5, -38); g.stroke();
    for (const y of [-46, -22]) { g.strokeStyle = rgba('#ffffff', 0.85); g.lineWidth = 0.9; g.beginPath(); g.ellipse(0, y, 12, 3, 0, 0, TAU); g.stroke(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.fillStyle = '#ffffff'; g.fillRect(Math.cos(a) * 12 - 0.6, y + Math.sin(a) * 3 - 0.6, 1.2, 1.2); } }
    poly(g, [-9, -12, 0, -16, 9, -12, 0, -9], 'rgba(200,240,255,0.9)', OUT, 0.8);
    grip(g, 14, '#2a4a6a', '#bfefff', 3.2); poly(g, [0, 14, 2.4, 17, 0, 21, -2.4, 17], 'rgba(200,240,255,0.9)', OUT, 0.6);
  },
  (g) => { // 虚無大剣ニヒル：中身の無い刃枠・内側に星空
    aura(g, 0, -34, 24, '#b06bff', 0.3);
    const outer = [0, -60, 7, -52, 7, -14, -7, -14, -7, -52];
    path(g, outer); fs(g, '#0a0614', 1);
    g.save(); path(g, outer); g.clip();
    const gr = g.createRadialGradient(0, -36, 0, 0, -36, 24); gr.addColorStop(0, '#5a2a9a'); gr.addColorStop(1, '#05020a'); g.fillStyle = gr; g.fillRect(-8, -60, 16, 48);
    g.fillStyle = '#fff'; for (let i = 0; i < 14; i++) g.fillRect(-5 + ((i * 29) % 10), -56 + i * 3, 0.7, 0.7);
    g.restore();
    path(g, [0, -60, 7, -52, 7, -14, 4.6, -14, 4.6, -51, 0, -56, -4.6, -51, -4.6, -14, -7, -14, -7, -52]); fs(g, matX(g, MAT.violet, 7));
    for (const [x, y] of [[9, -40], [-10, -30], [9, -22]]) poly(g, [x, y - 3, x + 2, y, x, y + 3, x - 1.6, y], '#1a0a2a', '#b06bff', 0.7);
    poly(g, [-10, -12, -3, -16, 10, -13, 3, -10], '#1a0a2a', OUT, 0.8);
    grip(g, 14, '#0a0414', '#b06bff', 3.2); ell(g, 0, 15.5, 2.6, 2.6, '#000', '#b06bff', 0.9);
  },
];

// ------------------------------------------------------------
// 短剣・双剣
// ------------------------------------------------------------
const DAGGER = [
  (g) => { // 果物ナイフ：片刃・木の柄と鋲
    path(g, [-1.6, -3, 2, -3, 1.8, -12, -1.4, -17, -1.6, -12]); fs(g, matX(g, MAT.steel, 2));
    rr(g, -2, -3, 4, 8, 1.6, '#a87a4a', OUT, 0.7); ell(g, 0, -0.5, 0.6, 0.6, '#d8d8e0'); ell(g, 0, 3, 0.6, 0.6, '#d8d8e0');
  },
  (g) => { // 鋼の短剣：両刃・十字鍔
    blade(g, [0, -20, 2.2, -16, 2, -3.5, -2, -3.5, -2.2, -16], 'steel', 2.2);
    g.strokeStyle = 'rgba(60,80,120,0.6)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -17); g.lineTo(0, -5); g.stroke();
    rr(g, -5, -4, 10, 2, 0.8, matY(g, MAT.iron, -4, -2), OUT, 0.6); grip(g, 5.5, '#2a2a3a', '#0a0a14', 2.4); ell(g, 0, 6, 1.6, 1.6, MAT.iron[0], OUT, 0.6);
  },
  (g) => { // 暗殺者の刃：カランビット（指輪付きの鉤爪刃）
    g.beginPath(); g.moveTo(-1.5, -3); g.quadraticCurveTo(-3, -14, 5, -20); g.quadraticCurveTo(1, -13, 2, -3); g.closePath(); fs(g, matX(g, MAT.steel, 4));
    g.strokeStyle = '#ffe14d'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-1, -5); g.quadraticCurveTo(-1.6, -13, 4, -18.5); g.stroke();
    rr(g, -1.8, -3, 3.6, 6, 1.2, '#1a1a24', OUT, 0.7);
    g.beginPath(); g.arc(0, 6, 2.6, 0, TAU); g.strokeStyle = OUT; g.lineWidth = 2.2; g.stroke(); g.strokeStyle = '#8a8a9a'; g.lineWidth = 1.2; g.stroke();
  },
  (g) => { // 月影の短剣：三日月の刃
    aura(g, 2, -12, 10, '#9ad8ff', 0.3);
    g.beginPath(); g.arc(4, -11, 9, 1.9, 4.6); g.arc(7.5, -11.5, 7, 4.3, 2.2, true); g.closePath(); glowStroke(g, '#bfefff', 3, 0.5); fs(g, matX(g, MAT.ice, 4));
    ell(g, 5, -11, 1.8, 1.8, radial(g, 5, -11, 2, '#ffffff', '#59c8ff'), OUT, 0.5);
    rr(g, -3.5, -3, 7, 1.8, 0.8, matY(g, MAT.silver, -3, -1), OUT, 0.6); grip(g, 5.5, '#1a2a4a', '#9ad8ff', 2.4); ell(g, 0, 6, 1.6, 1.6, '#c8e8ff', OUT, 0.6);
  },
  (g) => { // 雷閃短刀イカヅチ：稲妻形の刃・苦無の輪
    aura(g, 0, -12, 11, '#ffe14d', 0.4);
    blade(g, [1, -24, 3, -17, 0.5, -15, 3, -9, 1, -7, 2, -3, -2, -3, -1, -8, -3, -10, -0.6, -13, -2.6, -17], 'thunder', 3, ['#fff7a0', 3, 0.6]);
    g.strokeStyle = '#ffffff'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(0.5, -21); g.lineTo(-0.6, -14); g.lineTo(1, -8); g.stroke();
    grip(g, 5, '#1a1a3a', '#ffe14d', 2.2); g.beginPath(); g.arc(0, 7.2, 2.2, 0, TAU); g.strokeStyle = OUT; g.lineWidth = 1.8; g.stroke(); g.strokeStyle = MAT.thunder[0]; g.lineWidth = 1; g.stroke();
  },
  (g) => { // 死神の双刃：交差する2本の刃と鎖
    aura(g, 0, -10, 12, '#b06bff', 0.3);
    for (const s of [-1, 1]) {
      g.save(); g.rotate(s * 0.42);
      g.beginPath(); g.moveTo(-1.6, -3); g.quadraticCurveTo(s * 2, -12, s * 4, -19); g.quadraticCurveTo(s * 2.6, -10, 1.6, -3); g.closePath(); fs(g, matX(g, MAT.obsidian, 3));
      g.strokeStyle = '#d0a0ff'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -5); g.quadraticCurveTo(s * 1.8, -11, s * 3.4, -17); g.stroke();
      rr(g, -1.4, -3, 2.8, 5.5, 1, '#2a1a2a', OUT, 0.6);
      g.restore();
    }
    chain(g, -2.2, 3, 2.2, 3, 3);
    g.beginPath(); g.moveTo(-2, 3.5); g.quadraticCurveTo(0, 9, 2, 3.5); g.strokeStyle = '#9aa0b0'; g.lineWidth = 0.7; g.stroke();
  },
  (g) => { // 星喰らいの短剣：三本の爪刃・黒い星核
    aura(g, 0, -10, 13, '#7a5aff', 0.35);
    for (const [a, l] of [[-0.45, 15], [0, 18], [0.45, 15]]) {
      g.save(); g.rotate(a);
      g.beginPath(); g.moveTo(-1.4, -4); g.quadraticCurveTo(-1.8, -l * 0.7, 2.6, -l); g.quadraticCurveTo(1.6, -l * 0.6, 1.4, -4); g.closePath(); fs(g, matX(g, MAT.violet, 2.6));
      g.restore();
    }
    rr(g, -5, -5, 10, 4.6, 2, '#1a1430', OUT, 0.8);
    ell(g, 0, -2.7, 2.4, 2.4, '#000', '#b0a0ff', 0.8); star(g, 0, -2.7, 1.4, '#ffffff', 4, 0.3);
    grip(g, 5, '#1a1430', '#7a5aff', 2.6);
  },
  (g) => { // 創世の針：極細の長針・光輪の柄
    aura(g, 0, -14, 14, '#fff0a0', 0.4);
    path(g, [0, -30, 0.9, -24, 0.8, -4, -0.8, -4, -0.9, -24]); glowStroke(g, '#ffffff', 2.4, 0.7); fs(g, matX(g, MAT.holy, 1), 0.6);
    g.strokeStyle = '#ffd700'; g.lineWidth = 1; g.beginPath(); g.arc(0, -3, 4.5, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(0, -3, 7, 2, 0, 0, TAU); g.stroke();
    star(g, 0, -3, 2.6, '#ffffff', 4, 0.3); rr(g, -1, -1, 2, 6, 0.8, '#fff4d0', OUT, 0.5); ell(g, 0, 6, 1.3, 1.3, '#ffd700', OUT, 0.5);
  },
  (g) => { // 終焉刃ゼロ・エッジ：ずれた2枚の破片・浮く柄
    aura(g, 0, -12, 14, '#ff1f3d', 0.35);
    path(g, [-0.6, -24, 2.4, -16, 0.4, -14]); glowStroke(g, '#ff1f3d', 2.6, 0.7); fs(g, '#05000a', 0.8);
    path(g, [-1.4, -12, 2.6, -11, 2, -4, -2.2, -4]); glowStroke(g, '#ff1f3d', 2.6, 0.7); fs(g, '#05000a', 0.8);
    g.strokeStyle = 'rgba(255,60,90,0.9)'; g.lineWidth = 0.6; g.setLineDash([1.2, 1.2]); g.beginPath(); g.moveTo(-3, -13.5); g.lineTo(4, -12.5); g.stroke(); g.setLineDash([]);
    poly(g, [-4.6, -2, 3, -3.4, 4.6, -1.4, -3, 0], '#1a0008', OUT, 0.6);
    rr(g, -1.2, 1.4, 2.4, 5, 1, '#1a0008', '#ff1f3d', 0.6); poly(g, [0, 8, 1.4, 9.6, 0, 11, -1.4, 9.6], '#ff1f3d');
  },
];

// ------------------------------------------------------------
// 槍
// ------------------------------------------------------------
const SPEAR = [
  (g) => { // 木の槍：削った穂先と紐
    g.beginPath(); g.moveTo(0.6, 16); g.quadraticCurveTo(-1.2, -14, 0, -44); g.strokeStyle = OUT; g.lineWidth = 3.8; g.stroke(); g.strokeStyle = '#9a6a3a'; g.lineWidth = 2.4; g.stroke();
    path(g, [0, -58, 3.2, -50, 2.4, -44, -2.4, -44, -3.2, -50]); fs(g, matX(g, ['#8a8a8a', '#d8d8d0', '#4a4a4a'], 3.2));
    g.strokeStyle = 'rgba(40,40,40,0.5)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-1.8, -52); g.lineTo(0.4, -49); g.moveTo(1.6, -54); g.lineTo(0, -51); g.stroke();
    g.strokeStyle = '#d8c8a0'; g.lineWidth = 0.8; for (let y = -45; y < -38; y += 1.2) { g.beginPath(); g.moveTo(-1.6, y); g.lineTo(1.6, y + 0.6); g.stroke(); }
    g.beginPath(); g.moveTo(1, -39); g.quadraticCurveTo(4, -36, 4, -30); g.strokeStyle = '#d8c8a0'; g.lineWidth = 0.6; g.stroke();
    for (const [x, a] of [[4, 0.2], [5.4, -0.3]]) { g.save(); g.translate(x, -28); g.rotate(a); ell(g, 0, 2.4, 1.2, 3.4, '#f0e8d8', OUT, 0.5); g.restore(); }
  },
  (g) => { // 鋼の槍：木葉形の穂
    shaft(g, 16, -44, '#7a5634', 2.2);
    blade(g, [0, -60, 3.6, -51, 1.8, -44, -1.8, -44, -3.6, -51], 'steel', 3.6);
    g.strokeStyle = 'rgba(60,80,120,0.6)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -57); g.lineTo(0, -46); g.stroke();
    rr(g, -1.8, -44, 3.6, 4, 1, matY(g, MAT.iron, -44, -40), OUT, 0.6); rr(g, -1.6, 13, 3.2, 3, 1, MAT.iron[0], OUT, 0.5);
    path(g, [-7, -41, -1.6, -42.4, 1.6, -42.4, 7, -41, 1.6, -40, -1.6, -40]); fs(g, matY(g, MAT.steel, -43, -40), 0.6);
    g.strokeStyle = '#b02030'; g.lineWidth = 1.4; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -39); g.quadraticCurveTo(s * 3, -34, s * 2, -30); g.stroke(); }
  },
  (g) => { // 竜騎兵の槍：円錐のランスと円盤の鍔
    shaft(g, 16, -8, '#5a3a22', 2.8);
    // 燕尾の旗（穂の付け根）
    path(g, [0.5, -44, 16, -41, 11, -37.5, 16, -34, 0.5, -32]); fs(g, matY(g, ['#2a5ad8', '#8ab0ff', '#0a2a7a'], -44, -32), 0.7);
    g.fillStyle = '#ffe14d'; g.beginPath(); g.arc(5, -38, 1.6, 0, TAU); g.fill();
    path(g, [0, -64, 5.4, -10, -5.4, -10]); fs(g, matX(g, MAT.steel, 5.4));
    g.strokeStyle = 'rgba(40,60,100,0.5)'; g.lineWidth = 0.7; for (const t of [0.3, 0.55, 0.8]) { g.beginPath(); g.moveTo(-5.4 * t, -64 + 54 * t); g.lineTo(5.4 * t, -64 + 54 * t); g.stroke(); }
    // 円錐の護拳（ヴァンプレイト）
    path(g, [-9, -4, -3, -12, 3, -12, 9, -4]); fs(g, matX(g, MAT.steel, 9), 0.8);
    ell(g, 0, -4, 9, 2.6, matX(g, MAT.iron, 9), OUT, 0.8);
  },
  (g) => { // 疾風槍ゲイル：翼の穂先と羽根
    aura(g, 0, -50, 12, '#5fe38f', 0.3);
    shaft(g, 16, -42, '#d8e8d0', 2);
    blade(g, [0, -64, 2.6, -54, 1.6, -44, -1.6, -44, -2.6, -54], 'silver', 2.6, ['#5fe38f', 3, 0.4]);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(s * 1.5, -44 + i * 2); g.quadraticCurveTo(s * (8 + i * 2), -50 + i * 3, s * (10 + i * 2), -42 + i * 4); g.quadraticCurveTo(s * (6 + i), -43 + i * 2, s * 1.5, -41 + i * 2); g.closePath(); fs(g, i % 2 ? '#e8fff2' : '#bff5d8', 0.5); }
    gem(g, 0, -44, 2, '#5fe38f');
  },
  (g) => { // 雷霆槍ケラウノス：稲妻の三叉
    aura(g, 0, -50, 15, '#ffe14d', 0.4);
    shaft(g, 16, -40, '#3a3a6a', 2.2);
    for (const s of [-1, 0, 1]) {
      const x = s * 5;
      path(g, s === 0 ? [0, -64, 2, -56, 0.4, -54, 2, -46, -2, -46, -0.4, -52, -2, -54] : [x + s * 2, -58, x + s * 2.4, -52, x + s * 0.6, -50, x + s * 1.6, -46, x - s * 1, -46, x - s * 0.2, -50, x - s * 0.2, -53]);
      glowStroke(g, '#fff7a0', 2.6, 0.6); fs(g, matX(g, MAT.thunder, 2.6), 0.7);
    }
    path(g, [-7, -47, 7, -47, 4, -41, -4, -41]); fs(g, matY(g, MAT.gold, -47, -41), 0.7);
    orb(g, 0, -43.5, 1.6, '#ffe14d');
  },
  (g) => { // 竜王槍ドラグーン：竜頭が咥える穂・鱗の柄
    aura(g, 0, -50, 14, '#b06bff', 0.3);
    shaft(g, 16, -40, '#3a2a4a', 2.6);
    g.strokeStyle = 'rgba(200,160,255,0.6)'; g.lineWidth = 0.6; for (let y = -36; y < 12; y += 3) { g.beginPath(); g.arc(0, y, 1.2, 0, Math.PI); g.stroke(); }
    blade(g, [0, -70, 3.4, -60, 2.4, -52, -2.4, -52, -3.4, -60], 'silver', 3.4);
    path(g, [-4, -40, -4, -48, -2, -52, 3, -54, 6, -50, 3.6, -48, 5, -44, 3, -40]); fs(g, matX(g, MAT.violet, 5), 0.8);
    poly(g, [-3, -48, -8, -56, -2.6, -51], '#e0d8f0', OUT, 0.6); poly(g, [-1.6, -50, -4, -59, -0.6, -52], '#e0d8f0', OUT, 0.6);
    ell(g, 2.6, -49.5, 1, 0.8, '#ffe14d'); g.fillStyle = '#fff'; g.fillRect(3.4, -47, 0.8, 1.4);
  },
  (g) => { // 天穿の神槍：螺旋のドリル穂先
    aura(g, 0, -52, 16, '#fff0a0', 0.4);
    shaft(g, 16, -40, '#fff4d0', 2.4);
    path(g, [0, -72, 5, -42, -5, -42]); glowStroke(g, '#fff0a0', 4, 0.5); fs(g, matX(g, MAT.holy, 5));
    g.strokeStyle = '#c89a30'; g.lineWidth = 0.9;
    for (let i = 0; i < 6; i++) { const y = -45 - i * 4.6, w = 5 * (1 - (i * 4.6 + 3) / 30); g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y - 3.4, w * 0.95, y - 1.4); g.stroke(); }
    for (const y of [-34, -28]) { g.strokeStyle = rgba('#ffd700', 0.9); g.lineWidth = 0.9; g.beginPath(); g.ellipse(0, y, 7, 2, 0, 0, TAU); g.stroke(); }
    ell(g, 0, -42, 6, 1.8, matX(g, MAT.gold, 6), OUT, 0.7);
  },
  (g) => { // 創世槍アクシス：十字の四枚刃・浮遊する光環
    aura(g, 0, -54, 20, '#fff6c0', 0.45);
    shaft(g, 16, -44, '#ffffff', 2.4);
    blade(g, [0, -74, 2.6, -62, 1.4, -54, -1.4, -54, -2.6, -62], 'holy', 2.6, ['#ffffff', 3, 0.6]);
    for (const s of [-1, 1]) blade(g, [s * 1.4, -58, s * 12, -56, s * 1.4, -53], 'holy', 4, ['#ffffff', 2, 0.5]);
    blade(g, [0, -54, 1.6, -48, 0, -44, -1.6, -48], 'gold', 1.6);
    for (const [y, r] of [[-58, 9], [-38, 6], [-24, 4.5]]) { g.strokeStyle = rgba('#ffd700', 0.95); g.lineWidth = 1.1; g.beginPath(); g.ellipse(0, y, r, r * 0.3, 0, 0, TAU); g.stroke(); }
    star(g, 0, -58, 3.4, '#ffffff', 4, 0.25);
  },
  (g) => { // 終焉槍ヴォイドランス：虚無の触手と複数の刃・鎖
    aura(g, 0, -52, 18, '#ff1f3d', 0.35);
    shaft(g, 16, -40, '#14060c', 2.6);
    chain(g, -1, -30, -6, 6, 9, '#6a5a6a');
    for (const [a, l] of [[-0.35, 22], [0, 30], [0.35, 22]]) {
      g.save(); g.translate(0, -42); g.rotate(a);
      path(g, [0, -l, 2.4, -l * 0.5, 1, -l * 0.4, 2, -l * 0.2, -1.4, 0, -2, -l * 0.3, -0.8, -l * 0.45, -2.2, -l * 0.6]); glowStroke(g, '#ff1f3d', 2.6, 0.7); fs(g, '#05000a', 0.7);
      g.restore();
    }
    ell(g, 0, -42, 3.4, 3.4, '#000', '#ff1f3d', 1); ell(g, 0, -42, 1, 2.4, '#ff1f3d');
  },
];

// ------------------------------------------------------------
// 弓（握りが原点。弓の腹は +x 側）
// ------------------------------------------------------------
function limbs(g, pts, col, w, glow) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 4) g.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]);
  if (glow) glowStroke(g, glow[0], w + 3, glow[1]);
  g.strokeStyle = OUT; g.lineWidth = w + 1.6; g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.stroke();
}
// キャラが手に持つとき：弦はキャラ側で引き絞って描くので省略できる
let HELD = false, NO_STRING = false;
export function setHeldMode(held, noString) { HELD = !!held; NO_STRING = !!noString; }
/** 弓の上端の位置（弦を引くアニメ用、下端は y を反転） */
export const BOW_TIPS = { w_bow_0: [-1, -22], w_bow_1: [-2, -24], w_bow_2: [0, -30], w_bow_3: [0, -24], w_bow_4: [-2, -26], w_bow_5: [5.4, -23.2], w_bow_6: [0, -26], w_bow_7: [-1, -27], w_bow_8: [-2, -26] };
function bowString(g, x, y0, y1, c = 'rgba(255,255,255,0.9)') { if (NO_STRING) return; g.strokeStyle = c; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
const BOW = [
  (g) => { // 狩人の弓：素朴な丸木弓
    limbs(g, [-1, -22, 8, 0, -1, 22], '#9a6a3a', 2.2);
    if (!HELD) { // アイコンでは矢をつがえた姿
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-1, -22); g.lineTo(-6, 0); g.lineTo(-1, 22); g.stroke();
      g.beginPath(); g.moveTo(-6, 0); g.lineTo(13, 0); g.strokeStyle = OUT; g.lineWidth = 1.8; g.stroke(); g.strokeStyle = '#c8a070'; g.lineWidth = 0.9; g.stroke();
      poly(g, [17, 0, 12, -2, 12, 2], matX(g, MAT.iron, 2), OUT, 0.5);
      for (const s of [-1, 1]) poly(g, [-6, 0, -9, s * 2.6, -4, s * 0.6], '#d84a3a', OUT, 0.4);
    } else bowString(g, -1, -22, 22);
    rr(g, 2.4, -3, 3, 6, 1, '#5a3a1e', OUT, 0.6);
  },
  (g) => { // 鋼の弓：角ばった鋼の反り弓
    g.beginPath(); g.moveTo(-2, -24); g.lineTo(4, -18); g.lineTo(5, -4); g.lineTo(5, 4); g.lineTo(4, 18); g.lineTo(-2, 24);
    g.strokeStyle = OUT; g.lineWidth = 3.6; g.stroke(); g.strokeStyle = matX(g, MAT.steel, 4); g.lineWidth = 2.2; g.stroke();
    bowString(g, -2, -24, 24); if (!NO_STRING) { g.beginPath(); g.moveTo(-2, -24); g.lineTo(1, 0); g.lineTo(-2, 24); g.strokeStyle = 'rgba(200,210,230,0.5)'; g.lineWidth = 0.5; g.stroke(); }
    for (const y of [-24, 24]) { ell(g, -2, y, 3.2, 3.2, matX(g, MAT.steel, 3), OUT, 0.7); ell(g, -2, y, 1, 1, '#2a2a3a'); }
    rr(g, 3, -5, 5, 10, 1.2, '#2a2a3a', OUT, 0.6); poly(g, [8, -2, 12, -1, 12, 1, 8, 2], matX(g, MAT.steel, 2), OUT, 0.5);
  },
  (g) => { // 森の長弓：長い弓身に蔓と葉
    limbs(g, [0, -30, 9, 0, 0, 30], '#6a4a2a', 2.2); bowString(g, 0, -30, 30);
    g.strokeStyle = '#3a8a3a'; g.lineWidth = 0.8; g.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20, y = -28 + t * 56, x = 2 + 8 * (1 - Math.pow(2 * t - 1, 2)) * 0.48 + Math.sin(i * 1.6) * 1.2; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    for (const [x, y, a] of [[4, -18, -0.6], [6.4, -6, 0.5], [6, 8, -0.5], [3.6, 20, 0.6]]) { g.save(); g.translate(x, y); g.rotate(a); ell(g, 2, 0, 2.6, 1.2, '#4aa84a', OUT, 0.5); g.restore(); }
    rr(g, 3, -4, 3.2, 8, 1, '#3a2a14', OUT, 0.6);
  },
  (g) => { // 風詠みの弓：羽根の弓身
    aura(g, 4, 0, 16, '#5fe38f', 0.25);
    limbs(g, [0, -24, 8, 0, 0, 24], '#e8f0e0', 2); bowString(g, 0, -24, 24);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = s * (8 + i * 4); g.beginPath(); g.moveTo(5 - i * 0.6, y); g.quadraticCurveTo(12 + i, y - s * 2, 14 + i * 1.5, y + s * 3); g.quadraticCurveTo(10, y + s * 1, 5 - i * 0.6, y + s * 1.6); g.closePath(); fs(g, i % 2 ? '#d8ffe8' : '#9ff0c8', 0.5); }
    gem(g, 6, 0, 2.2, '#5fe38f');
  },
  (g) => { // 天翔弓アルテミア：鳥翼の反り弓・三日月の飾り
    aura(g, 4, 0, 18, '#5fe38f', 0.3);
    limbs(g, [-2, -26, 3, -22, 6, -10, 9, 0, 6, 10, 3, 22, -2, 26], '#f0e8c0', 2.2, ['#ffffff', 0.4]);
    bowString(g, -2, -26, 26);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(5, s * 10); g.quadraticCurveTo(16, s * 14, 18, s * 24); g.quadraticCurveTo(12, s * 18, 6, s * 18); g.closePath(); fs(g, '#ffffff', 0.6); g.strokeStyle = '#d4c27a'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(7, s * 13); g.quadraticCurveTo(13, s * 16, 15, s * 21); g.stroke(); }
    g.beginPath(); g.arc(9, 0, 4, -1.6, 1.6); g.arc(10.6, 0, 3, 1.4, -1.4, true); g.closePath(); fs(g, '#ffd34f', 0.6);
  },
  (g) => { // 月神弓セレーネ：弓全体が三日月・月の円盤
    aura(g, 6, 0, 20, '#9ad8ff', 0.4);
    g.beginPath(); g.arc(-6, 0, 26, -1.1, 1.1); g.arc(-12, 0, 24, 1.05, -1.05, true); g.closePath(); glowStroke(g, '#bfefff', 4, 0.5); fs(g, matX(g, MAT.ice, 10));
    bowString(g, -6 + 26 * Math.cos(1.1), -26 * Math.sin(1.1), 26 * Math.sin(1.1));
    ell(g, 16, 0, 5, 5, radial(g, 16, 0, 5.5, '#ffffff', '#9ad8ff'), OUT, 0.7); g.fillStyle = 'rgba(80,140,200,0.35)'; g.beginPath(); g.arc(17.4, -1, 1.4, 0, TAU); g.arc(15, 2, 1, 0, TAU); g.fill();
    for (const s of [-1, 1]) star(g, 10, s * 18, 1.8, '#ffffff', 4, 0.3);
  },
  (g) => { // 星界弓アストラ：光の線と星で描かれた弓
    aura(g, 4, 0, 20, '#3df5ff', 0.35);
    const pts = [[0, -26], [5, -18], [8, -8], [9, 0], [8, 8], [5, 18], [0, 26]];
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = rgba('#3df5ff', 0.4); g.lineWidth = 4; g.stroke(); g.strokeStyle = '#bff8ff'; g.lineWidth = 1; g.stroke();
    pts.forEach(([x, y], i) => star(g, x, y, i === 3 ? 3.2 : 2, '#ffffff', 4, 0.3));
    bowString(g, 0, -26, 26, 'rgba(160,250,255,0.9)');
    g.strokeStyle = rgba('#3df5ff', 0.7); g.lineWidth = 0.6; g.beginPath(); g.ellipse(9, 0, 4, 9, 0, 0, TAU); g.stroke();
  },
  (g) => { // 創世弓オーロラ：オーロラの帯・光輪・小翼
    aura(g, 4, 0, 22, '#fff0a0', 0.4);
    const cols = ['#ff7a9a', '#ffd34f', '#7affb0', '#7ac8ff', '#c08aff'];
    cols.forEach((c, i) => { g.beginPath(); g.moveTo(-1, -27 + i * 0.6); g.quadraticCurveTo(10 + i * 1.1, 0, -1, 27 - i * 0.6); g.strokeStyle = rgba(c, 0.9); g.lineWidth = 1.1; g.stroke(); });
    bowString(g, -1, -27, 27);
    g.strokeStyle = '#ffd700'; g.lineWidth = 1.2; g.beginPath(); g.arc(9, 0, 6, 0, TAU); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(9, s * 3); g.quadraticCurveTo(18, s * 6, 20, s * 13); g.quadraticCurveTo(14, s * 8, 9, s * 7); g.closePath(); fs(g, '#ffffff', 0.5); }
    star(g, 9, 0, 3, '#ffffff', 4, 0.3);
  },
  (g) => { // 終焉弓エンドレイン：四枚の弓腕（X字）・虚無の目・鎖
    aura(g, 4, 0, 20, '#ff1f3d', 0.35);
    for (const [y0, y1] of [[-26, -4], [-20, -2], [26, 4], [20, 2]]) { g.beginPath(); g.moveTo(-2, y0); g.quadraticCurveTo(10, y0 * 0.5, 8, y1); g.strokeStyle = OUT; g.lineWidth = 3.2; g.stroke(); g.strokeStyle = '#2a0a14'; g.lineWidth = 2; g.stroke(); glowStroke(g, '#ff1f3d', 0.8, 0.9); }
    for (const y of [-26, -20, 20, 26]) poly(g, [-2, y, -5, y + (y < 0 ? -3 : 3), -1, y + (y < 0 ? 1 : -1)], '#ff1f3d');
    bowString(g, -2, -26, 26, 'rgba(255,60,90,0.9)'); bowString(g, -2, -20, 20, 'rgba(255,60,90,0.6)');
    ell(g, 8, 0, 4.4, 3, '#000', '#ff1f3d', 1); ell(g, 8, 0, 1.4, 2.6, '#ff1f3d');
    chain(g, 8, 3, 2, 14, 5, '#6a5a6a');
  },
];

// ------------------------------------------------------------
// 杖
// ------------------------------------------------------------
const STAFF = [
  (g) => { // 木の杖：節くれた枝と若葉
    g.beginPath(); g.moveTo(0, 16); g.quadraticCurveTo(-2, -10, 1, -32); g.bezierCurveTo(3, -44, -6, -50, -8, -44); g.bezierCurveTo(-9, -38, -3, -38, -3, -42);
    g.strokeStyle = OUT; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#8a5a32'; g.lineWidth = 3.4; g.stroke();
    g.beginPath(); g.moveTo(1, -30); g.quadraticCurveTo(7, -34, 8, -42); g.strokeStyle = OUT; g.lineWidth = 2.6; g.stroke(); g.strokeStyle = '#8a5a32'; g.lineWidth = 1.4; g.stroke();
    ell(g, -0.6, -18, 1.6, 1, '#5a3a1e'); ell(g, 1, -6, 1.4, 0.9, '#5a3a1e');
    for (const [x, y, a] of [[6, -46, -0.4], [-4, -48, 0.6], [3, -40, 0.9]]) { g.save(); g.translate(x, y); g.rotate(a); ell(g, 0, -2, 1.4, 2.8, '#5ab84a', OUT, 0.5); g.restore(); }
  },
  (g) => { // 魔術師の杖：三本爪で宝玉を掴む
    shaft(g, 16, -40, '#6b4a2a', 2.4);
    for (const s of [-1, 0, 1]) { g.beginPath(); g.moveTo(s * 1.2, -40); g.quadraticCurveTo(s * 8.5, -45, s * 4.4, -54); g.strokeStyle = OUT; g.lineWidth = 2.6; g.stroke(); g.strokeStyle = '#8a6a3a'; g.lineWidth = 1.4; g.stroke(); }
    aura(g, 0, -47, 10, '#b06bff', 0.55); orb(g, 0, -47, 5, '#b06bff');
    rr(g, -1.8, -40, 3.6, 2, 0.6, '#c9a227');
  },
  (g) => { // 賢者の杖：鉤状の頭と遊環
    shaft(g, 16, -40, '#3a3a5a', 2.2);
    g.beginPath(); g.moveTo(0, -40); g.quadraticCurveTo(-1, -54, 7, -56); g.quadraticCurveTo(12, -54, 9, -48); g.strokeStyle = OUT; g.lineWidth = 3.2; g.stroke(); g.strokeStyle = matX(g, MAT.silver, 6); g.lineWidth = 2; g.stroke();
    for (const [x, y] of [[8, -44], [10, -41]]) { g.beginPath(); g.arc(x, y, 2.2, 0, TAU); g.strokeStyle = OUT; g.lineWidth = 1.6; g.stroke(); g.strokeStyle = '#ffd34f'; g.lineWidth = 0.9; g.stroke(); }
    aura(g, 5, -52, 6, '#ffe14d', 0.5); orb(g, 4.6, -51, 2, '#ffe14d');
    g.strokeStyle = '#ffe14d'; g.lineWidth = 0.7; for (let y = -38; y < -26; y += 2.4) { g.beginPath(); g.moveTo(-1.4, y); g.lineTo(1.4, y + 1); g.stroke(); }
  },
  (g) => { // 星屑の杖：星形の頭と星屑の環
    aura(g, 0, -50, 14, '#fff0a0', 0.45);
    shaft(g, 16, -42, '#e8e0f8', 2.2);
    g.strokeStyle = rgba('#ffe680', 0.9); g.lineWidth = 0.9; g.beginPath(); g.ellipse(0, -50, 11, 3.4, -0.3, 0, TAU); g.stroke();
    star(g, 0, -50, 8, OUT, 5, 0.45); star(g, 0, -50, 7, '#ffd34f', 5, 0.45); star(g, 0, -50, 3.6, '#fff8d0', 5, 0.45);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; star(g, Math.cos(a) * 11, -50 + Math.sin(a) * 3.4, 1, '#ffffff', 4, 0.3); }
    rr(g, -2, -43, 4, 2.4, 0.8, '#ffd34f', OUT, 0.5);
  },
  (g) => { // 紅蓮杖フレイヤ：炎の形の結晶と金属の渦
    aura(g, 0, -50, 15, '#ff6a1a', 0.5);
    shaft(g, 16, -40, '#3a1008', 2.4);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -40); g.quadraticCurveTo(s * 9, -42, s * 7, -50); g.quadraticCurveTo(s * 5, -46, s * 2, -45); g.strokeStyle = OUT; g.lineWidth = 2.6; g.stroke(); g.strokeStyle = MAT.gold[0]; g.lineWidth = 1.4; g.stroke(); }
    g.beginPath(); g.moveTo(0, -62); g.quadraticCurveTo(5, -55, 4, -48); g.quadraticCurveTo(3, -43, 0, -42); g.quadraticCurveTo(-4, -43, -4, -49); g.quadraticCurveTo(-4, -53, -1, -55); g.quadraticCurveTo(-1, -51, 1, -51); g.quadraticCurveTo(2, -56, 0, -62); g.closePath();
    glowStroke(g, '#ffb030', 3, 0.6); fs(g, matY(g, MAT.flame, -62, -42), 0.8);
  },
  (g) => { // 天魔杖ルシフェル：白と黒の片翼・闇の宝玉
    aura(g, 0, -50, 16, '#b06bff', 0.35);
    shaft(g, 16, -42, '#e8e8f0', 2.2); g.strokeStyle = '#2a1a3a'; g.lineWidth = 1; g.beginPath(); g.moveTo(0.6, 14); g.lineTo(0.6, -40); g.stroke();
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, -47); g.quadraticCurveTo(s * (7 + i * 3), -52 - i * 3, s * (11 + i * 2.6), -48 - i * 5); g.quadraticCurveTo(s * (6 + i * 2), -46 - i, 0, -44); g.closePath(); fs(g, s < 0 ? (i % 2 ? '#ffffff' : '#f0f0f8') : (i % 2 ? '#2a1a3a' : '#1a0a2a'), 0.5); }
    orb(g, 0, -47, 3.8, '#7a2ad8'); g.strokeStyle = '#ffd34f'; g.lineWidth = 0.8; g.beginPath(); g.arc(0, -47, 5, 0, TAU); g.stroke();
  },
  (g) => { // 星界杖コスモス：惑星が周回する天球儀
    aura(g, 0, -52, 18, '#7ab0ff', 0.4);
    shaft(g, 16, -40, '#1a1a4a', 2.4);
    rr(g, -2, -42, 4, 3, 1, MAT.gold[0], OUT, 0.5);
    for (const [rx, ry, a] of [[13, 4, -0.4], [10, 3, 0.5], [7, 7, 0]]) { g.strokeStyle = rgba('#bfd8ff', 0.85); g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, -52, rx, ry, a, 0, TAU); g.stroke(); }
    aura(g, 0, -52, 6, '#fff6c0', 0.9); orb(g, 0, -52, 3, '#ffd34f');
    for (const [x, y, r, c] of [[12, -56, 1.8, '#ff8a5a'], [-9, -50, 1.5, '#7ac8ff'], [4, -46, 1.2, '#c8a0ff'], [-5, -58, 1, '#ffffff']]) orb(g, x, y, r, c);
  },
  (g) => { // 創世杖アルファ：巨大な光輪と浮遊結晶
    aura(g, 0, -52, 22, '#fff0a0', 0.5);
    shaft(g, 16, -40, '#fff8e0', 2.4);
    g.strokeStyle = '#ffd700'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, -54, 12, 0, TAU); g.stroke();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; poly(g, [Math.cos(a) * 12, -54 + Math.sin(a) * 12, Math.cos(a + 0.12) * 16, -54 + Math.sin(a + 0.12) * 16, Math.cos(a + 0.24) * 12, -54 + Math.sin(a + 0.24) * 12], '#ffd700'); }
    path(g, [0, -66, 4, -54, 0, -42, -4, -54]); glowStroke(g, '#ffffff', 3, 0.7); fs(g, 'rgba(255,255,240,0.95)', 0.7);
    for (const [x, y] of [[-9, -42], [9, -42], [0, -72]]) poly(g, [x, y - 2.6, x + 1.6, y, x, y + 2.6, x - 1.6, y], '#e8f8ff', OUT, 0.5);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 2, -42); g.quadraticCurveTo(s * 8, -38, s * 9, -32); g.quadraticCurveTo(s * 5, -36, s * 1.4, -38); g.closePath(); fs(g, '#ffffff', 0.5); }
  },
  (g) => { // 終焉杖オメガ：Ω の頭にブラックホールと降着円盤・砕けた柄
    aura(g, 0, -52, 20, '#ff1f3d', 0.35);
    shaft(g, 16, 2, '#14060c', 2.4); shaft(g, -2, -24, '#14060c', 2.4); shaft(g, -28, -40, '#14060c', 2.4);
    g.beginPath(); g.arc(0, -52, 10, 0.75, Math.PI - 0.75, true); g.strokeStyle = OUT; g.lineWidth = 4.4; g.stroke(); g.strokeStyle = '#2a0a14'; g.lineWidth = 3; g.stroke(); glowStroke(g, '#ff1f3d', 0.9, 0.9);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 7.4, -45); g.lineTo(s * 12, -42); g.strokeStyle = OUT; g.lineWidth = 4; g.stroke(); g.strokeStyle = '#2a0a14'; g.lineWidth = 2.6; g.stroke(); }
    g.strokeStyle = rgba('#ff8a3a', 0.9); g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, -52, 8, 2.4, -0.3, 0, TAU); g.stroke();
    ell(g, 0, -52, 4.4, 4.4, '#000000', '#ff1f3d', 1);
    for (const [x, y] of [[4, -30], [-4, -26], [3, -4]]) poly(g, [x, y - 2, x + 1.4, y, x, y + 2, x - 1.4, y], '#1a0008', '#ff1f3d', 0.6);
  },
];

// ------------------------------------------------------------
// 魔導書（中心 0,-6 付近）
// ------------------------------------------------------------
function book(g, x, y, w, h, cover, page, spine) {
  rr(g, x, y, w, h, 1.6, cover, OUT, 0.9);
  g.fillStyle = page; g.fillRect(x + w - 2, y + 1.4, 1.4, h - 2.8);
  rr(g, x, y, 3.2, h, 1.2, spine || cover, OUT, 0.6);
}
const TOME = [
  (g) => { // 古い手帳：くたびれた小冊子と留め紐
    g.save(); g.rotate(-0.12); book(g, -6, -15, 12, 16, '#8a6a4a', '#e8dcc0', '#6a4a2a');
    g.strokeStyle = 'rgba(60,30,10,0.5)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-1, -12); g.lineTo(4, -11); g.moveTo(-1, -9.5); g.lineTo(3, -9); g.stroke();
    g.strokeStyle = '#3a2214'; g.lineWidth = 1; g.beginPath(); g.moveTo(6, -7); g.lineTo(9, -6); g.lineTo(8, -2); g.stroke(); g.restore();
  },
  (g) => { // 入門魔導書：金属の角と五芒星
    g.save(); g.rotate(-0.1); book(g, -8, -17, 16, 19, '#3a4a8a', '#f4ecd8', '#2a3a6a');
    for (const [x, y] of [[-8, -17], [5, -17], [-8, -1], [5, -1]]) poly(g, [x, y, x + 3, y, x + (x < 0 ? 0 : 3), y + 3], '#c0c8d8');
    g.strokeStyle = '#d8c070'; g.lineWidth = 0.8; g.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * TAU * 2 / 5 - Math.PI / 2; g.lineTo(1 + Math.cos(a) * 4, -7.5 + Math.sin(a) * 4); } g.stroke(); g.restore();
  },
  (g) => { // 賢者の魔導書：分厚い装丁と浮遊する頁
    aura(g, 0, -8, 14, '#ffe14d', 0.25);
    g.save(); g.rotate(-0.08);
    rr(g, -9, -18, 18, 22, 2, '#5a2a1a', OUT, 1); g.fillStyle = '#efe4c8'; g.fillRect(6.6, -16.6, 2, 19);
    g.strokeStyle = '#d8a01a'; g.lineWidth = 1; g.strokeRect(-5.6, -15, 11, 16);
    for (const [x, y] of [[-5.6, -15], [5.4, -15], [-5.6, 1], [5.4, 1]]) ell(g, x, y, 1.2, 1.2, '#d8a01a');
    gem(g, 0, -7, 3, '#ffe14d'); g.restore();
    g.save(); g.translate(11, -22); g.rotate(0.4); rr(g, -3, -4, 6, 8, 0.6, '#f8f0dc', OUT, 0.6); g.strokeStyle = 'rgba(120,80,30,0.6)'; g.lineWidth = 0.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-2, -2 + i * 2); g.lineTo(2, -2 + i * 2); g.stroke(); } g.restore();
  },
  (g) => { // 星詠みの書：開いた星図
    aura(g, 0, -8, 16, '#fff0a0', 0.35);
    for (const s of [-1, 1]) { path(g, [0, -4, s * 11, -7, s * 11, -19, 0, -16]); fs(g, '#16224a', 0.9); path(g, [0, -4.6, s * 10, -8, s * 10, -18.2, 0, -15.2]); fs(g, '#1e2e6a', 0.4); }
    g.strokeStyle = rgba('#fff0a0', 0.9); g.lineWidth = 0.5; g.beginPath(); g.moveTo(-8, -15); g.lineTo(-5, -11); g.lineTo(-2, -13); g.moveTo(3, -9); g.lineTo(6, -14); g.lineTo(9, -11); g.stroke();
    for (const [x, y] of [[-8, -15], [-5, -11], [-2, -13], [3, -9], [6, -14], [9, -11]]) star(g, x, y, 1.2, '#ffffff', 4, 0.3);
    g.strokeStyle = '#ffd34f'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -16); g.lineTo(0, -4); g.stroke();
    star(g, 0, -24, 3, '#fff6c0', 4, 0.3);
  },
  (g) => { // 禁呪書グリモワール：鎖で封印・表紙の目
    aura(g, 0, -8, 15, '#b06bff', 0.3);
    g.save(); g.rotate(-0.1);
    rr(g, -9, -19, 18, 22, 2, '#2a1030', OUT, 1); g.fillStyle = '#d8ccb8'; g.fillRect(6.6, -17.6, 2, 19);
    for (const [x, y] of [[-9, -19], [9, -19], [-9, 3], [9, 3]]) poly(g, [x, y, x + (x < 0 ? 4 : -4), y, x, y + (y < 0 ? 4 : -4)], '#8a7a9a', OUT, 0.5);
    ell(g, 0, -8, 5, 3.4, '#f8e8f0', OUT, 0.8); ell(g, 0, -8, 2, 3.2, '#b06bff'); ell(g, 0, -8, 0.7, 2.4, '#000');
    g.strokeStyle = '#2a1030'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-5, -11.6); g.quadraticCurveTo(0, -13.5, 5, -11.6); g.stroke();
    chain(g, -11, -15, 11, -1, 10, '#a8a0b8'); chain(g, -11, -1, 11, -15, 10, '#a8a0b8');
    rr(g, -2.4, -9.4, 4.8, 4.4, 1, '#c9a227', OUT, 0.6); g.fillStyle = '#2a1030'; g.fillRect(-0.4, -8.2, 0.8, 2);
    g.restore();
  },
  (g) => { // 天啓の聖典：開いた頁から光・表紙に翼
    aura(g, 0, -14, 20, '#fff0a0', 0.5);
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.28; g.fillStyle = 'rgba(255,248,200,0.35)'; g.beginPath(); g.moveTo(0, -12); g.lineTo(Math.cos(a - 0.06) * 28, -12 + Math.sin(a - 0.06) * 28); g.lineTo(Math.cos(a + 0.06) * 28, -12 + Math.sin(a + 0.06) * 28); g.closePath(); g.fill(); }
    for (const s of [-1, 1]) { path(g, [0, -4, s * 11, -7, s * 11, -18, 0, -15]); fs(g, '#fffaf0', 0.9); g.strokeStyle = '#d8a01a'; g.lineWidth = 0.7; g.strokeRect(s < 0 ? -9.5 : 1.5, -15.5, 8, 9); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(s * 11, -10 - i * 2); g.quadraticCurveTo(s * (16 + i * 2), -16 - i * 3, s * (18 + i), -9 - i * 3); g.quadraticCurveTo(s * 14, -8 - i * 2, s * 11, -6 - i * 2); g.closePath(); fs(g, '#ffffff', 0.5); }
    g.strokeStyle = '#d8a01a'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -15); g.lineTo(0, -4); g.stroke();
    g.fillStyle = '#d8a01a'; g.fillRect(-6.6, -12, 1.2, 4); g.fillRect(-8.2, -10.6, 4.4, 1.2);
  },
  (g) => { // 星界の写本：本の周囲を頁が環状に浮遊
    aura(g, 0, -10, 20, '#7ab0ff', 0.35);
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; const x = Math.cos(a) * 15, y = -10 + Math.sin(a) * 6; g.save(); g.translate(x, y); g.rotate(a + 1.2); rr(g, -2.4, -3, 4.8, 6, 0.5, i % 2 ? '#e8f0ff' : '#ffffff', OUT, 0.5); g.restore(); }
    g.save(); g.rotate(-0.1); book(g, -7, -18, 14, 17, '#1a2a7a', '#e8f0ff', '#0a1a5a');
    g.strokeStyle = '#9ab8ff'; g.lineWidth = 0.7; g.beginPath(); g.arc(0, -9.5, 4.4, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(0, -9.5, 6.6, 2, 0.4, 0, TAU); g.stroke();
    orb(g, 0, -9.5, 1.8, '#ffd34f'); g.restore();
  },
  (g) => { // 創世記：頁の中に渦巻く銀河
    aura(g, 0, -12, 22, '#fff0a0', 0.45);
    for (const s of [-1, 1]) { path(g, [0, -3, s * 12, -6, s * 12, -20, 0, -17]); fs(g, '#fffaf0', 0.9); }
    g.save(); g.translate(0, -11); g.scale(1, 0.55);
    for (let k = 0; k < 2; k++) { g.beginPath(); for (let t = 0; t < 12; t += 0.3) { const r = t * 0.9, a = t * 0.7 + k * Math.PI; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.strokeStyle = rgba(k ? '#c08aff' : '#7ab0ff', 0.9); g.lineWidth = 1.2; g.stroke(); }
    g.restore();
    aura(g, 0, -11, 4, '#ffffff', 1); g.strokeStyle = '#ffd700'; g.lineWidth = 1; g.beginPath(); g.ellipse(0, -26, 9, 2.6, 0, 0, TAU); g.stroke();
    for (const [x, y] of [[-9, -22], [9, -22], [0, -30]]) star(g, x, y, 1.6, '#ffffff', 4, 0.3);
  },
  (g) => { // 終焉の黙示録：無数の目・破れた頁・棘
    aura(g, 0, -10, 20, '#ff1f3d', 0.35);
    for (const [x, y, a] of [[-13, -20, -0.5], [13, -18, 0.6], [-11, 2, 0.3]]) { g.save(); g.translate(x, y); g.rotate(a); poly(g, [-2.6, -3.4, 2.6, -3, 2, 1, 0.4, 3.4, -1, 1.2, -2.6, 3], '#d8c0b8', OUT, 0.5); g.restore(); }
    g.save(); g.rotate(-0.08);
    rr(g, -9, -20, 18, 23, 2, '#0a0408', OUT, 1);
    for (const [x, y] of [[-9, -12], [9, -14], [-9, -2], [9, 0]]) poly(g, [x, y - 2, x + (x < 0 ? -4 : 4), y, x, y + 2], '#3a2a2a', OUT, 0.5);
    for (const [x, y, r] of [[0, -9, 3], [-4.6, -15, 1.6], [4.6, -15, 1.6], [-4, -2, 1.4], [4.4, -3, 1.2]]) { ell(g, x, y, r * 1.4, r, '#ffe8e8', OUT, 0.5); ell(g, x, y, r * 0.5, r * 0.9, '#ff1f3d'); }
    g.strokeStyle = '#ff1f3d'; g.lineWidth = 0.7; g.beginPath(); g.arc(0, -9, 7, 0, TAU); g.stroke();
    g.restore();
  },
];

// ------------------------------------------------------------
// 鎌（刃は -x 側へ伸びる）
// ------------------------------------------------------------
const SCYTHE = [
  (g) => { // 草刈り鎌：小さな手鎌
    rr(g, -1.6, -14, 3.2, 20, 1.2, '#8a5a32', OUT, 0.7);
    g.beginPath(); g.moveTo(1, -14); g.quadraticCurveTo(-4, -26, -14, -22); g.quadraticCurveTo(-6, -22, -1, -12); g.closePath(); fs(g, matX(g, MAT.iron, 8));
  },
  (g) => { // 鋼の鎌：標準の戦鎌
    shaft(g, 16, -36, '#5a4030', 2.4);
    g.beginPath(); g.moveTo(1.8, -36); g.quadraticCurveTo(3.4, -54, -6, -70); g.quadraticCurveTo(-3, -54, -2.6, -36); g.closePath(); fs(g, matX(g, MAT.steel, 4));
    g.strokeStyle = 'rgba(60,80,120,0.5)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0.6, -40); g.quadraticCurveTo(1, -54, -4, -64); g.stroke();
    rr(g, -2.6, -38, 5.2, 4, 1, MAT.iron[0], OUT, 0.6); for (const y of [-37, -35]) { g.fillStyle = OUT; g.fillRect(-2.6, y, 5.2, 0.5); }
    rr(g, -1.6, -18, 3.2, 2, 0.6, MAT.iron[0], OUT, 0.5); rr(g, -4, -14, 8, 1.8, 0.6, MAT.iron[0], OUT, 0.5);
  },
  (g) => { // 墓守の大鎌：吊り下げたランタン
    aura(g, 6, -30, 8, '#ffe14d', 0.5);
    shaft(g, 16, -44, '#2a2a30', 2.4);
    g.beginPath(); g.moveTo(1.4, -44); g.quadraticCurveTo(-16, -54, -32, -38); g.quadraticCurveTo(-16, -46, 0, -39); g.closePath(); fs(g, matX(g, MAT.iron, 14));
    chain(g, 1, -40, 7, -31, 4, '#8a8a9a');
    poly(g, [4, -31, 10, -31, 11, -29, 3, -29], '#2a2a30', OUT, 0.6);
    rr(g, 3.6, -29, 6.8, 9, 1.4, 'rgba(255,230,120,0.95)', OUT, 0.8); ell(g, 7, -24.5, 1.4, 2.2, '#ff9a2a');
    g.fillStyle = '#2a2a30'; g.fillRect(6.6, -29, 0.8, 9); poly(g, [3.6, -20, 10.4, -20, 8.6, -18, 5.4, -18], '#2a2a30', OUT, 0.6);
  },
  (g) => { // 月蝕の大鎌：三日月の刃と黒い月
    aura(g, -12, -44, 14, '#9ad8ff', 0.3);
    shaft(g, 16, -42, '#1a2a4a', 2.4);
    g.beginPath(); g.arc(-12, -38, 16, -2.9, -0.2); g.arc(-12, -33, 13, -0.35, -2.75, true); g.closePath(); glowStroke(g, '#bfefff', 3, 0.5); fs(g, matX(g, MAT.ice, 14));
    ell(g, -12, -46, 4.6, 4.6, '#0a0a1a', '#bfefff', 1);
    rr(g, -2, -44, 4, 4, 1, MAT.silver[0], OUT, 0.6);
  },
  (g) => { // 冥府鎌タナトス：骨の柄と髑髏の継ぎ目
    aura(g, -10, -42, 14, '#b06bff', 0.3);
    shaft(g, 16, -40, '#e4dcc4', 2.6);
    for (let y = -34; y < 14; y += 8) ell(g, 0, y, 2.4, 1.4, '#d8d0b8', OUT, 0.5);
    g.beginPath(); g.moveTo(2, -44); g.quadraticCurveTo(-14, -58, -34, -42); g.lineTo(-30, -41); g.quadraticCurveTo(-24, -45, -22, -42); g.quadraticCurveTo(-12, -48, 0, -40); g.closePath(); fs(g, matX(g, MAT.obsidian, 16));
    ell(g, 0, -43, 4.2, 3.8, '#e8e0c8', OUT, 0.8); ell(g, -1.6, -43.6, 1, 1.2, '#b06bff'); ell(g, 1.6, -43.6, 1, 1.2, '#b06bff'); g.fillStyle = '#2a1a1a'; g.fillRect(-1.4, -40.6, 2.8, 0.8);
  },
  (g) => { // 魂狩りの大鎌：両刃・魂の鬼火
    aura(g, 0, -42, 18, '#7affb0', 0.3);
    shaft(g, 16, -40, '#1a1424', 2.4);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -42); g.quadraticCurveTo(s * 14, -54, s * 28, -40); g.quadraticCurveTo(s * 14, -47, 0, -38); g.closePath(); fs(g, matX(g, MAT.obsidian, 14)); g.strokeStyle = '#7affb0'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(s * 2, -43); g.quadraticCurveTo(s * 14, -51, s * 25, -41); g.stroke(); }
    orb(g, 0, -41, 2.6, '#7affb0');
    for (const [x, y] of [[-14, -30], [12, -28]]) { aura(g, x, y, 4, '#7affb0', 0.7); ell(g, x, y, 1.4, 1.8, '#e8fff2'); }
  },
  (g) => { // 星喰いの大鎌：結晶の刃と虚ろな星核
    aura(g, -12, -42, 18, '#7a5aff', 0.35);
    shaft(g, 16, -42, '#e0d8ff', 2.2);
    path(g, [1, -44, -8, -54, -20, -52, -32, -40, -20, -46, -10, -44, -2, -38]); glowStroke(g, '#b0a0ff', 3, 0.5); fs(g, 'rgba(180,160,255,0.85)', 0.9);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-8, -54); g.lineTo(-10, -44); g.moveTo(-20, -52); g.lineTo(-20, -46); g.stroke();
    ell(g, 0, -42, 3.6, 3.6, '#05020a', '#b0a0ff', 1); star(g, 0, -42, 2, '#ffffff', 4, 0.3);
  },
  (g) => { // 創世鎌エデン：蔦が絡む白い刃と花
    aura(g, -12, -42, 18, '#7affb0', 0.35);
    shaft(g, 16, -42, '#f0f0e8', 2.4);
    g.beginPath(); g.moveTo(1.4, -44); g.quadraticCurveTo(-14, -56, -32, -42); g.quadraticCurveTo(-16, -47, 0, -39); g.closePath(); glowStroke(g, '#ffffff', 3, 0.6); fs(g, matX(g, MAT.holy, 14));
    g.strokeStyle = '#3aa84a'; g.lineWidth = 1; g.beginPath(); for (let y = 14; y > -44; y -= 2) g.lineTo(Math.sin(y * 0.5) * 2, y); g.stroke();
    for (const [x, y, c] of [[-2, -10, '#ff8ac8'], [2, -24, '#ffffff'], [-1, -36, '#ffd34f'], [-16, -48, '#ff8ac8']]) { for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ell(g, x + Math.cos(a) * 1.4, y + Math.sin(a) * 1.4, 1.1, 1.1, c); } ell(g, x, y, 0.7, 0.7, '#ffe14d'); }
  },
  (g) => { // 終焉鎌ネクロ・ゼロ：柄の欠片を三枚の三日月刃が周回
    aura(g, 0, -34, 22, '#ff1f3d', 0.35);
    shaft(g, 12, -20, '#14060c', 2.4);
    for (let i = 0; i < 3; i++) {
      g.save(); g.translate(0, -34); g.rotate(i * TAU / 3 + 0.3);
      g.beginPath(); g.arc(0, -10, 12, -2.6, -0.5); g.arc(0, -6, 10, -0.7, -2.4, true); g.closePath(); glowStroke(g, '#ff1f3d', 3, 0.7); fs(g, '#05000a', 0.8);
      g.restore();
    }
    ell(g, 0, -34, 4, 4, '#000', '#ff1f3d', 1); ell(g, 0, -34, 1.2, 3, '#ff1f3d');
  },
];

// ------------------------------------------------------------
// 魔法陣（中心 0,-12）
// ------------------------------------------------------------
function ring(g, r, c, w = 1, a = 0.95) { g.strokeStyle = rgba(c, a); g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
function polyStar(g, n, step, r, c, w = 0.9) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= n; i++) { const a = i * TAU * step / n - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); }
const CIRCLE = [
  (g) => { // 落書きの魔法陣：歪んだチョーク線
    g.translate(0, -12); g.strokeStyle = 'rgba(230,220,255,0.9)'; g.lineWidth = 1.1;
    g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i * TAU / 24, r = 10 + Math.sin(i * 2.7) * 0.9; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke();
    g.beginPath(); g.moveTo(-6, 5); g.lineTo(0.5, -8); g.lineTo(6.5, 4.4); g.lineTo(-6.4, 4.2); g.stroke();
    g.fillStyle = 'rgba(230,220,255,0.9)'; g.font = 'bold 4px sans-serif'; g.fillText('?', -1, 2);
  },
  (g) => { // 基礎魔法陣：円と三角
    g.translate(0, -12); aura(g, 0, 0, 14, '#b06bff', 0.3);
    ring(g, 11, '#c8a0ff', 1.2); ring(g, 8.6, '#c8a0ff', 0.6);
    polyStar(g, 3, 1, 8.6, '#e8d8ff'); ell(g, 0, 0, 1.6, 1.6, '#ffffff');
  },
  (g) => { // 五芒魔法陣：五芒星と文字の輪
    g.translate(0, -12); aura(g, 0, 0, 15, '#b06bff', 0.35);
    ring(g, 12, '#b06bff', 1.4); ring(g, 9.6, '#e0c8ff', 0.7);
    polyStar(g, 5, 2, 9.6, '#ffffff', 1);
    for (let i = 0; i < 20; i++) { const a = i * TAU / 20; g.fillStyle = '#e0c8ff'; g.fillRect(Math.cos(a) * 10.8 - 0.4, Math.sin(a) * 10.8 - 0.4, 0.8, 0.8); }
  },
  (g) => { // 星辰魔法陣：星座の点と線
    g.translate(0, -12); aura(g, 0, 0, 16, '#fff0a0', 0.35);
    ring(g, 12.5, '#ffe680', 1.2); ring(g, 10, '#ffe680', 0.5);
    const pts = [[-6, -5], [-2, -7], [3, -4], [6, 1], [1, 5], [-4, 3]];
    g.strokeStyle = 'rgba(255,240,180,0.9)'; g.lineWidth = 0.6; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
    pts.forEach(([x, y]) => star(g, x, y, 1.6, '#ffffff', 4, 0.3));
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; star(g, Math.cos(a) * 12.5, Math.sin(a) * 12.5, 1.4, '#ffd34f', 4, 0.3); }
  },
  (g) => { // 天球魔法陣：立体的な天球儀
    g.translate(0, -12); aura(g, 0, 0, 16, '#fff0a0', 0.35);
    ring(g, 12, '#ffd34f', 1.4);
    for (const [rx, ry, a] of [[12, 4, 0], [12, 4, 1.05], [12, 4, -1.05], [4, 12, 0]]) { g.strokeStyle = rgba('#ffe680', 0.85); g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, 0, rx, ry, a, 0, TAU); g.stroke(); }
    orb(g, 0, 0, 3, '#ffd34f'); orb(g, 9, -6, 1.2, '#ffffff');
  },
  (g) => { // 神聖魔法陣セフィラ：生命の樹（10の球と経路）
    g.translate(0, -12); aura(g, 0, 0, 18, '#fff0a0', 0.4);
    ring(g, 14, '#fff0a0', 1.2);
    const N = [[0, -11], [-5, -7], [5, -7], [-5, -1], [5, -1], [0, 1.5], [-5, 5], [5, 5], [0, 8], [0, 12]];
    const E = [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 5], [5, 6], [5, 7], [6, 7], [6, 8], [7, 8], [8, 9], [1, 5], [2, 5]];
    g.strokeStyle = 'rgba(255,240,180,0.85)'; g.lineWidth = 0.6; for (const [a, b] of E) { g.beginPath(); g.moveTo(N[a][0], N[a][1]); g.lineTo(N[b][0], N[b][1]); g.stroke(); }
    N.forEach(([x, y], i) => orb(g, x, y, 1.5, ['#ffffff', '#7ac8ff', '#ff7a7a', '#ffd34f', '#7affb0', '#ffd34f', '#ff8ac8', '#c08aff', '#7ab0ff', '#d8a060'][i]));
  },
  (g) => { // 星界魔法陣コスモグラフ：多重の輪と惑星（チャクラム状）
    g.translate(0, -12); aura(g, 0, 0, 18, '#3df5ff', 0.35);
    for (const [r, w] of [[14, 1.6], [11, 0.7], [8, 1.1], [5, 0.6]]) ring(g, r, '#9ff8ff', w);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; poly(g, [Math.cos(a) * 14, Math.sin(a) * 14, Math.cos(a + 0.18) * 17, Math.sin(a + 0.18) * 17, Math.cos(a + 0.3) * 14, Math.sin(a + 0.3) * 14], '#3df5ff', OUT, 0.4); }
    for (const [r, a, c] of [[11, 0.6, '#ff8a5a'], [8, 2.4, '#7ac8ff'], [5, 4.2, '#ffd34f']]) orb(g, Math.cos(a) * r, Math.sin(a) * r, 1.5, c);
    orb(g, 0, 0, 2.2, '#ffffff');
  },
  (g) => { // 創世魔法陣アルケミア：六芒星と重層の幾何・浮遊結晶
    g.translate(0, -12); aura(g, 0, 0, 20, '#fff0a0', 0.45);
    ring(g, 15, '#ffd700', 1.6); ring(g, 12.5, '#ffd700', 0.6);
    polyStar(g, 6, 2, 12.5, '#fff6c0', 1); g.strokeStyle = '#fff6c0'; g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6; g.lineTo(Math.cos(a) * 6.5, Math.sin(a) * 6.5); } g.stroke();
    ring(g, 6.5, '#ffffff', 0.6);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.52; poly(g, [Math.cos(a) * 19, Math.sin(a) * 19 - 2.4, Math.cos(a) * 19 + 1.4, Math.sin(a) * 19, Math.cos(a) * 19, Math.sin(a) * 19 + 2.4, Math.cos(a) * 19 - 1.4, Math.sin(a) * 19], '#e8f8ff', OUT, 0.4); }
    star(g, 0, 0, 3.4, '#ffffff', 4, 0.3);
  },
  (g) => { // 終焉魔法陣ゼロ・サークル：砕けた円環と虚無の中心
    g.translate(0, -12); aura(g, 0, 0, 20, '#ff1f3d', 0.35);
    for (let i = 0; i < 7; i++) { const a0 = i * TAU / 7 + 0.15, a1 = a0 + TAU / 7 - 0.3, off = (i % 2 ? 1.6 : -1); g.strokeStyle = '#ff1f3d'; g.lineWidth = 1.6; g.beginPath(); g.arc(Math.cos(a0 + 0.3) * off, Math.sin(a0 + 0.3) * off, 14, a0, a1); g.stroke(); }
    polyStar(g, 7, 3, 10, 'rgba(255,60,90,0.8)', 0.7);
    aura(g, 0, 0, 7, '#000000', 1); ell(g, 0, 0, 4, 4, '#000', '#ff1f3d', 1);
    for (const [x, y] of [[13, -10], [-14, 7], [5, 15]]) poly(g, [x, y - 2, x + 1.4, y, x, y + 2, x - 1.4, y], '#1a0008', '#ff1f3d', 0.6);
  },
];

// ------------------------------------------------------------
// キャラクター専用（装備データに無い武器種）
// ------------------------------------------------------------
const SIGNATURE = {
  axe_garo(g) { // 木こりの髭斧
    shaft(g, 14, -30, '#8a5a32', 2.6);
    g.beginPath(); g.moveTo(1, -32); g.lineTo(9, -34); g.quadraticCurveTo(14, -26, 11, -14); g.quadraticCurveTo(8, -20, 1, -20); g.closePath(); fs(g, matX(g, MAT.iron, 8));
    g.strokeStyle = '#ff8a3d'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(10, -32); g.quadraticCurveTo(14, -24, 11.4, -16); g.stroke();
    rr(g, -2, -34, 4, 16, 1, '#5a3a22', OUT, 0.6);
  },
  axe_vald(g) { // 覇王の両刃戦斧（深紅）
    aura(g, 0, -30, 20, '#ff2a2a', 0.35);
    shaft(g, 18, -40, '#2a1a1a', 3);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 2, -40); g.quadraticCurveTo(s * 18, -48, s * 20, -30); g.quadraticCurveTo(s * 16, -18, s * 18, -12); g.quadraticCurveTo(s * 10, -22, s * 2, -22); g.closePath(); glowStroke(g, '#ff2a2a', 3, 0.45); fs(g, matX(g, MAT.crimson, 14)); }
    poly(g, [0, -52, 3, -42, -3, -42], MAT.gold[0], OUT, 0.7);
    rr(g, -3.4, -42, 6.8, 22, 1.4, matY(g, MAT.gold, -42, -20), OUT, 0.8); gem(g, 0, -31, 2.6, '#ff2a2a');
  },
  hammer_bolg(g) { // 雷神の戦槌（稲妻の棘）
    aura(g, 0, -34, 18, '#ffe14d', 0.4);
    shaft(g, 14, -26, '#3a3f5a', 2.8);
    rr(g, -12, -40, 24, 14, 3, matX(g, MAT.iron, 12), OUT, 1);
    g.fillStyle = MAT.thunder[0]; g.fillRect(-12, -35, 24, 3);
    for (const s of [-1, 1]) path(g, [s * 12, -37, s * 18, -39, s * 15, -34, s * 19, -31, s * 12, -30]), fs(g, matX(g, MAT.thunder, 4), 0.7);
    g.strokeStyle = '#ffffff'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-4, -40); g.lineTo(-1, -36); g.lineTo(-3, -33); g.lineTo(1, -27); g.stroke();
  },
  staff_yuki(g) { // 氷晶の王笏（ユキ）：雪の結晶を戴く細身の銀杖
    shaft(g, 16, -40, matX(g, MAT.silver, 1.4), 1.8);
    for (const y of [-8, -22, -34]) rr(g, -1.8, y, 3.6, 2, 0.8, MAT.ice[0], OUT, 0.5);
    aura(g, 0, -50, 14, '#9ae4ff', 0.5);
    g.save(); g.translate(0, -50);
    for (let i = 0; i < 6; i++) {
      g.save(); g.rotate(i * TAU / 6);
      path(g, [-1.2, 0, 0, -10, 1.2, 0]); fs(g, matX(g, MAT.ice, 1.2), 0.5);
      for (const k of [4, 7]) { g.beginPath(); g.moveTo(0, -k); g.lineTo(-2.6, -k - 2.6); g.moveTo(0, -k); g.lineTo(2.6, -k - 2.6); g.strokeStyle = OUT; g.lineWidth = 1.6; g.stroke(); g.strokeStyle = '#dff6ff'; g.lineWidth = 0.8; g.stroke(); }
      g.restore();
    }
    gem(g, 0, 0, 3.2, '#59c8ff');
    g.restore();
    g.beginPath(); g.moveTo(-5, -38); g.quadraticCurveTo(0, -42, 5, -38); g.strokeStyle = OUT; g.lineWidth = 2.6; g.stroke(); g.strokeStyle = MAT.silver[0]; g.lineWidth = 1.4; g.stroke();
  },
  sword_nox(g) { // 封じの魔剣（ノクス）：鎖と札で封印された黒い刃・柄元の目
    aura(g, 0, -20, 16, '#b06bff', 0.3);
    blade(g, [0, -42, 3, -36, 3.4, -6, -3.4, -6, -3, -36], 'obsidian', 3.4, ['#b06bff', 2.4, 0.4]);
    g.strokeStyle = '#ff3d6e'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -38); g.lineTo(0.8, -28); g.lineTo(-0.6, -18); g.lineTo(0.4, -9); g.stroke();
    chain(g, -4, -34, 4, -27, 5, '#b8b0c8'); chain(g, 4, -22, -4, -15, 5, '#b8b0c8');
    for (const [x, y, a] of [[4.5, -27, 0.25], [-4.5, -15, -0.3]]) { g.save(); g.translate(x, y); g.rotate(a); rr(g, -1.3, 0, 2.6, 7, 0.3, '#f4ecd8', OUT, 0.4); g.fillStyle = '#c81a3a'; g.fillRect(-0.6, 1.4, 1.2, 0.6); g.fillRect(-0.6, 3, 1.2, 2.4); g.restore(); }
    path(g, [-8, -4, -5, -8, -2, -6, 0, -9, 2, -6, 5, -8, 8, -4, 0, -3]); fs(g, matY(g, MAT.violet, -9, -3), 0.7);
    ell(g, 0, -5.6, 2.2, 1.4, '#ffffff', OUT, 0.5); ell(g, 0.2, -5.6, 0.7, 1.2, '#ff3d6e');
    grip(g, 8, '#2a1a3a', '#6a3a8a'); poly(g, [-1.8, 8, 1.8, 8, 0, 11.5], MAT.violet[0], OUT, 0.6);
  },
  circle_rin(g) { // 刻読みの陣（リン）：砂時計と稲妻の目盛り
    g.translate(0, -12); aura(g, 0, 0, 18, '#ffe14d', 0.35);
    ring(g, 15, '#ffe14d', 1.4);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12, r0 = i % 3 ? 12.5 : 11; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * 14.4, Math.sin(a) * 14.4); g.strokeStyle = '#fff6c0'; g.lineWidth = i % 3 ? 0.6 : 1.2; g.stroke(); }
    path(g, [-5, -8, 5, -8, 0.8, 0, 5, 8, -5, 8, -0.8, 0]); fs(g, 'rgba(255,240,170,0.35)', 0.9);
    g.fillStyle = '#ffe14d'; path(g, [-3.2, 6.6, 3.2, 6.6, 0, 3]); g.fill(); path(g, [-2, -6.6, 2, -6.6, 0, -4.6]); g.fill();
    rr(g, -6, -9.4, 12, 1.6, 0.6, MAT.gold[0], OUT, 0.5); rr(g, -6, 7.8, 12, 1.6, 0.6, MAT.gold[0], OUT, 0.5);
    g.strokeStyle = '#ffffff'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(10, -14); g.lineTo(13, -10); g.lineTo(11, -9); g.lineTo(15, -4); g.stroke();
    g.beginPath(); g.moveTo(-12, 9); g.lineTo(-9, 12); g.lineTo(-11, 13); g.lineTo(-7, 17); g.stroke();
  },
  staff_mel(g) { // 花咲く杖（メル）：蔓の杖と満開の花
    g.beginPath(); g.moveTo(0, 16); g.bezierCurveTo(-3, 0, 3, -18, -1, -38); g.strokeStyle = OUT; g.lineWidth = 3.6; g.stroke(); g.strokeStyle = '#5a9a3a'; g.lineWidth = 2.2; g.stroke();
    for (const [y, s] of [[-4, 1], [-16, -1], [-28, 1]]) { g.save(); g.translate(0, y); g.rotate(s * 0.9); ell(g, s * 3, 0, 3, 1.4, '#6ad86a', 0.5); g.restore(); }
    g.beginPath(); g.moveTo(-1, -30); g.quadraticCurveTo(-7, -34, -6, -40); g.strokeStyle = '#5a9a3a'; g.lineWidth = 1; g.stroke(); ell(g, -6, -41, 1.8, 2.4, '#ff8ab8', 0.5);
    aura(g, -1, -44, 12, '#ffb3d1', 0.5);
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - Math.PI / 2; g.save(); g.translate(-1 + Math.cos(a) * 4, -44 + Math.sin(a) * 4); g.rotate(a + Math.PI / 2); ell(g, 0, 0, 3.4, 4.6, radial(g, 0, 0, 5, '#ffe8f2', '#ff6aa8'), 0.6); g.restore(); }
    ell(g, -1, -44, 2.6, 2.6, radial(g, -1, -44, 3, '#fff8c0', '#ffc83d'), OUT, 0.6);
  },
  circle_chronoa(g) { // 時空の大時計陣（クロノア）：文字盤・二本の針・砂時計の飾り
    g.translate(0, -12); aura(g, 0, 0, 20, '#b06bff', 0.35);
    ell(g, 0, 0, 15.5, 15.5, 'rgba(26,16,48,0.85)', OUT, 1.2);
    ring(g, 15, '#ffcf3f', 1.6); ring(g, 10.5, '#b06bff', 0.8);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; if (i % 3 === 0) { g.save(); g.translate(Math.cos(a) * 12.8, Math.sin(a) * 12.8); g.rotate(a + Math.PI / 2); rr(g, -0.9, -1.6, 1.8, 3.2, 0.3, '#ffcf3f'); g.restore(); } else ell(g, Math.cos(a) * 12.8, Math.sin(a) * 12.8, 0.7, 0.7, '#fff0c0'); }
    g.strokeStyle = OUT; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -9.5); g.moveTo(0, 0); g.lineTo(6.5, 3); g.stroke();
    g.strokeStyle = '#ffcf3f'; g.lineWidth = 1.4; g.stroke();
    ell(g, 0, 0, 1.8, 1.8, '#ffcf3f', 0.6);
    g.strokeStyle = rgba('#b06bff', 0.8); g.lineWidth = 0.8; g.beginPath(); g.arc(0, 0, 18, -0.5, 1.2); g.stroke(); g.beginPath(); g.arc(0, 0, 18, 2.2, 3.6); g.stroke();
    chain(g, 0, 15.5, 0, 20, 3, '#ffcf3f'); path(g, [-2.6, 20, 2.6, 20, 0.5, 22.4, 2.6, 25, -2.6, 25, -0.5, 22.4]); fs(g, 'rgba(255,220,140,0.7)', 0.6);
  },
  fist_kaito(g) { // 炎の籠手
    aura(g, 0, -2, 10, '#ff6b3d', 0.55);
    rr(g, -5, -6, 10, 10, 3.6, matX(g, MAT.crimson, 5), OUT, 1);
    for (let i = 0; i < 4; i++) rr(g, -4.6 + i * 2.4, -7.4, 2.2, 3, 0.8, MAT.gold[0], OUT, 0.5);
    g.beginPath(); g.moveTo(-5, 2); g.quadraticCurveTo(-9, -4, -6, -10); g.quadraticCurveTo(-5, -4, -3, -2); g.closePath(); fs(g, matY(g, MAT.flame, -10, 2), 0.6);
  },
};

// ------------------------------------------------------------
// 公開 API
// ------------------------------------------------------------
const TYPE_TABLE = { sword: SWORD, greatsword: GREATSWORD, dagger: DAGGER, spear: SPEAR, bow: BOW, staff: STAFF, tome: TOME, scythe: SCYTHE, circle: CIRCLE };
export const WEAPON_TYPES_DRAWN = Object.keys(TYPE_TABLE);

/** 装備ID（w_sword_3 など）またはキャラ専用ID の描画関数 */
export function weaponDrawer(id) {
  if (SIGNATURE[id]) return SIGNATURE[id];
  const m = /^w_([a-z]+)_(\d)$/.exec(id || '');
  if (!m || !TYPE_TABLE[m[1]]) return null;
  return TYPE_TABLE[m[1]][+m[2]] || null;
}
export function drawWeaponById(g, id) {
  const f = weaponDrawer(id);
  if (!f) return false;
  g.save(); f(g); g.restore();
  return true;
}
/** 武器 ID から武器種（手持ち時の構え・攻撃モーション用） */
export function weaponKindOf(id) {
  if (!id) return 'sword';
  const m = /^w_([a-z]+)_/.exec(id);
  if (m) return m[1];
  const s = /^([a-z]+)_/.exec(id); // キャラ専用（staff_yuki など）は接頭辞が武器種
  return s ? s[1] : 'sword';
}
/** 手持ち時の縮尺（キャラの大きさに対して武器が大きくなりすぎないように） */
export const HELD_SCALE = { sword: 0.8, greatsword: 0.78, dagger: 0.95, spear: 0.68, bow: 0.82, staff: 0.72, tome: 0.85, scythe: 0.72, circle: 0.9, axe: 0.85, hammer: 0.85, fist: 1 };

/** 旧 API 互換：武器種だけ指定された場合は段階 tier の設計で描く */
export function drawWeapon(g, kind, o = {}) {
  const t = Math.max(0, Math.min(8, o.tier || 0));
  if (TYPE_TABLE[kind]) return drawWeaponById(g, 'w_' + kind + '_' + t);
  if (kind === 'axe') return drawWeaponById(g, t >= 3 ? 'axe_vald' : 'axe_garo');
  if (kind === 'hammer') return drawWeaponById(g, 'hammer_bolg');
  if (kind === 'fist') return drawWeaponById(g, 'fist_kaito');
  return false;
}
