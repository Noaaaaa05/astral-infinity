// =============================================================
// キャラクターデザイン用の小物（胴・帯・髪・リボンなど）
//   charParts.js の基本部品の上に、デザイン表（charDesigns*.js）で
//   繰り返し使う形をまとめたもの。
// =============================================================
import {
  OUT, TAU, shade, rgba, lin, rad, fo, smooth, pl, lock, band, curve, ell, glow, sparkle, star, gem,
  torsoPath, skirt, cape, featherWing, demonWing, halo, pauldron, trimLine,
} from './charParts.js';

export {
  OUT, TAU, shade, rgba, lin, rad, fo, smooth, pl, lock, band, curve, ell, glow, sparkle, star, gem,
  torsoPath, skirt, cape, featherWing, demonWing, halo, pauldron, trimLine,
};

/** 胴（服の色で塗る） */
export function body(g, c, col, o = {}) {
  torsoPath(g, c.T, c.S * (o.sw || 1), c.W * (o.ww || 1), c.H * (o.hw || 1), o.chest === undefined ? 0.6 : o.chest, o.neck === undefined ? 0.32 : o.neck);
  fo(g, lin(g, col, -c.S, -c.T, c.S, 0, 0.3, -0.42), 1.1);
}
/** 胴の形で切り抜いて描く（服の模様・切り替え） */
export function clipBody(g, c, fn, o = {}) {
  g.save();
  torsoPath(g, c.T, c.S * (o.sw || 1), c.W * (o.ww || 1), c.H * (o.hw || 1), o.chest === undefined ? 0.6 : o.chest, o.neck === undefined ? 0.32 : o.neck);
  g.clip(); fn(); g.restore();
}
export function belt(g, c, y, col, h = 2.2, buckle = '#d8b040', w = 1) {
  const x0 = -c.W * w - 0.6, x1 = c.W * w + 1.2;
  pl(g, [x0, y, x1, y - 0.4, x1, y + h - 0.4, x0, y + h]); fo(g, lin(g, col, 0, y, 0, y + h), 0.9);
  if (buckle) { pl(g, [1.2, y - 0.5, 3.6, y - 0.6, 3.6, y + h - 0.2, 1.2, y + h]); fo(g, rad(g, buckle, 2.4, y + h / 2, 2), 0.7); }
}
/** 先細りの帯（マフラー・リボン・触手） */
export function ribbon(g, pts, w0, w1, fill, lw = 1) {
  const n = pts.length / 2, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const j0 = Math.max(0, i - 1), j1 = Math.min(n - 1, i + 1);
    let dx = pts[j1 * 2] - pts[j0 * 2], dy = pts[j1 * 2 + 1] - pts[j0 * 2 + 1];
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = (w0 + (w1 - w0) * i / Math.max(1, n - 1)) / 2;
    L.push(pts[i * 2] - dy * w, pts[i * 2 + 1] + dx * w);
    R.push([pts[i * 2] + dy * w, pts[i * 2 + 1] - dx * w]);
  }
  const Rp = [];
  for (let i = R.length - 1; i >= 0; i--) Rp.push(R[i][0], R[i][1]);
  smooth(g, L.concat(Rp), true);
  fo(g, fill, lw);
}
export function hairGrad(g, col, y0 = -1.3, y1 = 1.4) {
  const gr = g.createLinearGradient(-0.4, y0, 0.5, y1);
  gr.addColorStop(0, shade(col, 0.28)); gr.addColorStop(0.45, col); gr.addColorStop(1, shade(col, -0.38));
  return gr;
}
/** 頭頂を覆う髪 */
export function cap(g, c, col, pts) {
  smooth(g, pts || [-1.06, 0.34, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.03, 0.04, 0.58, -0.26, 0.02, -0.36, -0.46, -0.12, -0.72, 0.36]);
  fo(g, hairGrad(g, col), 1.2 * c.u);
}
export function locks(g, c, col, list, grad) {
  g.beginPath();
  for (const L of list) lock(g, L[0], L[1], L[2], L[3], L[4], L[5], L[6]);
  fo(g, grad || hairGrad(g, col), 0.85 * c.u);
}
/** 髪のつや（天使の輪） */
export function shine(g, c, y = -0.62, w = 0.72) {
  g.strokeStyle = rgba('#ffffff', 0.42); g.lineWidth = 0.11;
  g.beginPath(); g.ellipse(0.05, y, w, w * 0.3, -0.12, Math.PI * 1.12, Math.PI * 1.86); g.stroke();
}
/** 風・揺れによる横ずれ（後ろ向きに流れる） */
export const wv = (c, k) => -((c.wind || 0) * k + (c.sway || 0) * k * 0.2);
export function rr2(g, x, y, w, h, col) { pl(g, [x, y, x + w, y, x + w, y + h, x, y + h]); fo(g, lin(g, col, x, y, x + w, y + h), 0.9); }
export function headClip(g) { g.beginPath(); g.ellipse(0, 0.05, 1.05, 1.12, 0, 0, TAU); g.clip(); }

/**
 * 背中に垂れる長い髪（頭の座標系）。
 * len: 頭頂からの長さ（頭の半径単位） w: 幅 tips: 毛先の房の数 jag: 尖った毛先
 */
export function longHair(g, c, col, o = {}) {
  const L = o.len || c.toWaist, w = o.w || 1.15, d = wv(c, o.wind === undefined ? 0.8 : o.wind), n = o.tips || 4;
  const x0 = -1.2 * w + d, x1 = (o.front === undefined ? 0.3 : o.front) + d * 0.6;
  const pts = [0.85, -0.5, 0.2, -1.08, -0.75, -0.9, -1.12 * w, -0.1, -1.2 * w + d * 0.35, L * 0.5];
  for (let i = 0; i <= n * 2; i++) {
    const t = i / (n * 2);
    pts.push(x0 + (x1 - x0) * t, L + (i % 2 ? -(o.tipD || 0.45) : Math.sin(t * 5) * 0.12));
  }
  pts.push(x1 + 0.05, L * 0.5, 0.7, 0.8, 1.0, 0.2);
  (o.jag ? pl : smooth)(g, pts);
  const gr = g.createLinearGradient(0, -1.1, 0.3, L);
  gr.addColorStop(0, shade(col, 0.25)); gr.addColorStop(0.35, col); gr.addColorStop(1, shade(col, o.dark === undefined ? -0.4 : o.dark));
  fo(g, o.fill || gr, 1.2 * c.u);
  g.strokeStyle = rgba('#000000', 0.16); g.lineWidth = 0.07;
  for (let i = 1; i <= 3; i++) {
    const x = -1.1 * w + i * (1.2 * w + 0.3) / 4;
    g.beginPath(); g.moveTo(x * 0.7, 0.3); g.quadraticCurveTo(x + d * 0.3, L * 0.55, x + d * 0.8, L - 0.5); g.stroke();
  }
}
/** 真っ直ぐ切り揃えた前髪（姫カット）と横の房 */
export function himeBangs(g, c, col, y = -0.02) {
  smooth(g, [-1.06, 0.4, -1.12, -0.35, -0.78, -0.95, -0.05, -1.16, 0.72, -1.0, 1.08, -0.45, 1.06, y + 0.05, 0.6, y, 0.1, y + 0.03, -0.35, y, -0.7, 0.3]);
  fo(g, hairGrad(g, col), 1.2 * c.u);
  // 横の房（顎まで真っ直ぐ）
  for (const x of [-0.82, 0.98]) { pl(g, [x - 0.16, -0.2, x + 0.18, -0.2, x + 0.16, 1.05, x - 0.18, 1.0]); fo(g, hairGrad(g, col), 0.85 * c.u); }
  g.strokeStyle = rgba('#000000', 0.18); g.lineWidth = 0.05;
  for (let x = -0.2; x < 1.0; x += 0.24) { g.beginPath(); g.moveTo(x, -0.6); g.lineTo(x + 0.02, y - 0.02); g.stroke(); }
}
/** 編んだ髪（三つ編み）。点列に沿って編み目を並べる */
export function braid(g, c, col, pts, w = 0.36) {
  const n = pts.length / 2;
  for (let i = n - 1; i >= 0; i--) {
    const x = pts[i * 2], y = pts[i * 2 + 1], r = w * (1 - i / n * 0.35);
    ell(g, x, y, r * 0.8, r * 0.62, hairGrad(g, col, y - r, y + r), 0.8 * c.u, (i % 2 ? 0.5 : -0.5));
  }
}
/** 星空の塗り（星界の体） */
export function starfield(g, x0, y0, w, h, seed, base = '#0a0a2a', starCol = '#ffffff') {
  const gr = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
  gr.addColorStop(0, shade(base, 0.25)); gr.addColorStop(0.5, base); gr.addColorStop(1, '#2a0a4a');
  g.fillStyle = gr; g.fillRect(x0, y0, w, h);
  let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < 40; i++) {
    const x = x0 + rnd() * w, y = y0 + rnd() * h, r = rnd() < 0.15 ? 0.7 : 0.3;
    g.fillStyle = rgba(starCol, 0.5 + rnd() * 0.5); g.fillRect(x - r / 2, y - r / 2, r, r);
  }
  glow(g, x0 + w * 0.3, y0 + h * 0.4, w * 0.4, '#b06bff', 0.25);
  glow(g, x0 + w * 0.7, y0 + h * 0.7, w * 0.3, '#3df5ff', 0.2);
}
/** 炎の舌（上向き） */
export function flame(g, x, y, h, w, col, col2) {
  g.beginPath();
  g.moveTo(x - w, y);
  g.quadraticCurveTo(x - w * 0.9, y - h * 0.5, x - w * 0.2, y - h * 0.6);
  g.quadraticCurveTo(x - w * 0.1, y - h * 0.85, x + w * 0.1, y - h);
  g.quadraticCurveTo(x + w * 0.4, y - h * 0.6, x + w * 0.35, y - h * 0.45);
  g.quadraticCurveTo(x + w * 1.1, y - h * 0.35, x + w, y);
  g.closePath();
  const gr = g.createLinearGradient(x, y, x, y - h);
  gr.addColorStop(0, col2 || '#ffe14d'); gr.addColorStop(0.5, col); gr.addColorStop(1, shade(col, -0.2));
  fo(g, gr, 0.8);
}
/** 雪の結晶 */
export function snowflake(g, x, y, r, col, lw = 0.5) {
  g.save(); g.translate(x, y); g.strokeStyle = col; g.lineWidth = lw;
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r);
    g.moveTo(0, -r * 0.55); g.lineTo(r * 0.25, -r * 0.75); g.moveTo(0, -r * 0.55); g.lineTo(-r * 0.25, -r * 0.75); g.stroke();
  }
  g.restore();
}
/** 歯車 */
export function gear(g, x, y, r, teeth, col, rot = 0, lw = 0.8) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = i * Math.PI / teeth, a1 = (i + 1) * Math.PI / teeth, R = i % 2 ? r * 0.8 : r;
    g.lineTo(Math.cos(a0 + 0.06) * R, Math.sin(a0 + 0.06) * R); g.lineTo(Math.cos(a1 - 0.06) * R, Math.sin(a1 - 0.06) * R);
  }
  g.closePath(); g.moveTo(r * 0.35, 0); g.arc(0, 0, r * 0.35, 0, TAU, true);
  fo(g, lin(g, col, -r, -r, r, r, 0.35, -0.35), lw);
  g.restore();
}
/** 稲妻（ジグザグの光線） */
export function bolt(g, pts, col, w = 1) {
  g.save(); g.lineJoin = 'miter';
  g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.strokeStyle = rgba(col, 0.35); g.lineWidth = w * 3; g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.4; g.stroke();
  g.restore();
}
/** 頭の上の王冠（頭の座標系） */
export function crown(g, c, col, o = {}) {
  const y = o.y === undefined ? -0.95 : o.y, w = o.w || 0.7, h = o.h || 0.55, n = o.n || 5, x = o.x || 0.1;
  const pts = [x - w, y + 0.12];
  for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2); pts.push(x - w + 2 * w * t, y - (i % 2 ? h * 0.45 : h) * (o.tilt ? 1 - t * 0.2 : 1)); }
  pts.push(x + w, y + 0.12);
  g.save(); g.translate(x, y); g.rotate(o.rot || -0.12); g.translate(-x, -y);
  pl(g, pts); fo(g, lin(g, col, x - w, y - h, x + w, y + 0.1, 0.45, -0.35), 1 * c.u);
  for (let i = 0; i <= n; i++) { const px = x - w + 2 * w * i / n; ell(g, px, y - h - 0.04, 0.07, 0.07, o.gem || '#ff3d5a', 0.6 * c.u); }
  gem(g, x, y - 0.06, 0.14, o.gem || '#ff3d5a', 0.6 * c.u);
  g.restore();
}
/** 尖った耳（エルフ・獣人の上向きの耳は個別に描く） */
export function catEar(g, c, x, y, rot, col, inner) {
  g.save(); g.translate(x, y); g.rotate(rot);
  pl(g, [-0.36, 0.1, -0.08, -0.72, 0.36, 0.06]); fo(g, lin(g, col, 0, -0.7, 0, 0.1), 1 * c.u);
  pl(g, [-0.2, 0.02, -0.07, -0.46, 0.18, 0.0]); fo(g, inner || '#ff9ab8', 0);
  g.restore();
}
/** 矢筒（背中） */
export function quiver(g, x, y, ang, col, n = 3, fletch = '#ffffff') {
  g.save(); g.translate(x, y); g.rotate(ang);
  for (let i = 0; i < n; i++) {
    const ax = -1.2 + i * 1.2;
    band(g, [ax, -8, ax, -14], 0.5, '#d8c8a0', 0.6);
    pl(g, [ax - 1, -13, ax, -16.4, ax + 1, -13]); fo(g, fletch, 0.6);
  }
  pl(g, [-2.6, -8, 2.6, -8, 2.2, 8, -2.2, 8]); fo(g, lin(g, col, -2.6, 0, 2.6, 0), 1);
  band(g, [-2.6, -6, 2.6, -6], 0.9, shade(col, 0.35), 0.5);
  band(g, [-2.4, 5, 2.4, 5], 0.9, shade(col, 0.35), 0.5);
  g.restore();
}
/** 星座の線と星（点列を順に結ぶ） */
export function constellation(g, pts, col, a = 0.8) {
  g.strokeStyle = rgba(col, a * 0.6); g.lineWidth = 0.4;
  g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke();
  for (let i = 0; i < pts.length; i += 2) { glow(g, pts[i], pts[i + 1], 2.2, col, a * 0.6); sparkle(g, pts[i], pts[i + 1], 1.1, '#ffffff'); }
}
void curve; void star; void halo; void featherWing; void demonWing; void pauldron; void skirt; void cape; void trimLine;
