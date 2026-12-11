// =============================================================
// キャラクター描画の部品（陰影・曲線・顔・手足・衣装・翼・光輪）
//   charDesigns.js（31人の個別デザイン）と charArt.js（骨格・ポーズ）から使う。
//   座標：右向き。陰影は左上からの光を想定し、輪郭線は濃紺。
// =============================================================
import { shade, rgba } from '../core/util.js';

export const OUT = 'rgba(18,12,30,0.95)';
export const TAU = Math.PI * 2;
export { shade, rgba };

// ------------------------------------------------------------
// 塗り・線
// ------------------------------------------------------------
/** 明→基本色→暗 の直線グラデーション（立体感） */
export function lin(g, col, x0, y0, x1, y1, hi = 0.3, lo = -0.35) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, shade(col, hi)); gr.addColorStop(0.45, col); gr.addColorStop(1, shade(col, lo));
  return gr;
}
export function rad(g, col, x, y, r, hi = 0.4, lo = -0.3) {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
  gr.addColorStop(0, shade(col, hi)); gr.addColorStop(0.55, col); gr.addColorStop(1, shade(col, lo));
  return gr;
}
/** 現在のパスを塗って輪郭線を引く */
export function fo(g, fill, lw = 1) {
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw) { g.strokeStyle = OUT; g.lineWidth = lw; g.stroke(); }
}
/** 点列を通る滑らかな曲線（Catmull-Rom） */
export function smooth(g, pts, closed = true, begin = true) {
  const n = pts.length / 2;
  if (begin) g.beginPath();
  g.moveTo(pts[0], pts[1]);
  const P = (i) => { i = closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i)); return i * 2; };
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    g.bezierCurveTo(
      pts[b] + (pts[c] - pts[a]) / 6, pts[b + 1] + (pts[c + 1] - pts[a + 1]) / 6,
      pts[c] - (pts[d] - pts[b]) / 6, pts[c + 1] - (pts[d + 1] - pts[b + 1]) / 6,
      pts[c], pts[c + 1]);
  }
  if (closed) g.closePath();
}
export function pl(g, pts, close = true) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  if (close) g.closePath();
}
/** 先細りの房（髪・炎・羽根）。beginPath は呼び出し側 */
export function lock(g, x0, y0, cx, cy, x1, y1, w) {
  const dx = cx - x0, dy = cy - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w / 2, ny = dx / L * w / 2;
  g.moveTo(x0 + nx, y0 + ny);
  g.quadraticCurveTo(cx + nx * 0.55, cy + ny * 0.55, x1, y1);
  g.quadraticCurveTo(cx - nx * 0.55, cy - ny * 0.55, x0 - nx, y0 - ny);
}
/** 輪郭付きの太線（手足・帯・柄） */
export function band(g, pts, w, col, lw = 1.6) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.strokeStyle = OUT; g.lineWidth = w + lw; g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.stroke();
}
export function curve(g, x0, y0, cx, cy, x1, y1, w, col, lw = 1.4) {
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1);
  if (lw) { g.strokeStyle = OUT; g.lineWidth = w + lw; g.stroke(); }
  g.strokeStyle = col; g.lineWidth = w; g.stroke();
}
export function ell(g, x, y, rx, ry, fill, lw = 0, rot = 0) {
  g.beginPath(); g.ellipse(x, y, Math.max(0.05, rx), Math.max(0.05, ry), rot, 0, TAU);
  fo(g, fill, lw);
}
export function glow(g, x, y, r, col, a = 0.5) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
export function sparkle(g, x, y, r, col) {
  g.fillStyle = col; g.beginPath();
  g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r);
  g.fill();
}
export function star(g, x, y, r, col, n = 5, k = 0.45, rot = 0) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath(); g.fillStyle = col; g.fill();
}
export function gem(g, x, y, r, col, lw = 0.6) {
  pl(g, [x, y - r, x + r * 0.8, y, x, y + r, x - r * 0.8, y]);
  fo(g, rad(g, col, x, y, r * 1.3, 0.7, -0.2), lw);
}
/** 細い光の線（衣装の金縁・紋様） */
export function trimLine(g, pts, col, w = 0.8, closed = false) {
  pl(g, pts, closed); g.strokeStyle = col; g.lineWidth = w; g.stroke();
}

// ------------------------------------------------------------
// 2本の骨の逆運動学（肘・膝の位置）
//   bend: +1 で関節が進行方向（右）側、-1 で反対側
// ------------------------------------------------------------
export function ik(ax, ay, tx, ty, l1, l2, bend = 1) {
  let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy) || 0.001;
  const m = l1 + l2 - 0.05;
  if (d > m) { tx = ax + dx / d * m; ty = ay + dy / d * m; dx = tx - ax; dy = ty - ay; d = m; }
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const A = Math.acos(cosA), base = Math.atan2(dy, dx), ang = base - A * bend;
  return [ax, ay, ax + Math.cos(ang) * l1, ay + Math.sin(ang) * l1, tx, ty];
}

// ------------------------------------------------------------
// 手足
// ------------------------------------------------------------
/** 関節点 [x0,y0,x1,y1,x2,y2] を、上下で太さの違う肢として描く */
export function limb(g, p, w0, w1, col, hi = true) {
  band(g, [p[0], p[1], p[2], p[3]], w0, col);
  band(g, [p[2], p[3], p[4], p[5]], w1, col);
  ell(g, p[2], p[3], Math.min(w0, w1) / 2, Math.min(w0, w1) / 2, col);
  if (hi) {
    g.strokeStyle = rgba('#ffffff', 0.22); g.lineWidth = Math.max(0.6, w0 * 0.28);
    g.beginPath(); g.moveTo(p[0] - 0.4, p[1]); g.lineTo(p[2] - 0.4, p[3]); g.lineTo(p[4] - 0.4, p[5]); g.stroke();
  }
}
/** 部分（例：前腕の籠手）を肢の上に重ねる。t0..t1 は 2本目の骨の範囲 */
export function segPart(g, p, t0, t1, w, col, lw = 1.3) {
  const x0 = p[2] + (p[4] - p[2]) * t0, y0 = p[3] + (p[5] - p[3]) * t0;
  const x1 = p[2] + (p[4] - p[2]) * t1, y1 = p[3] + (p[5] - p[3]) * t1;
  band(g, [x0, y0, x1, y1], w, col, lw);
}
export function hand(g, x, y, r, col, kind = 'mitt', ang = 0) {
  if (kind === 'claw' || kind === 'bone') {
    g.save(); g.translate(x, y); g.rotate(ang);
    for (let i = -1; i <= 1; i++) {
      g.beginPath(); g.moveTo(i * r * 0.5, 0); g.quadraticCurveTo(i * r * 0.9, r * 1.3, i * r * 0.4 + r * 0.6, r * 2.1);
      g.strokeStyle = OUT; g.lineWidth = r * 0.75; g.stroke(); g.strokeStyle = kind === 'bone' ? '#e8e2d0' : col; g.lineWidth = r * 0.45; g.stroke();
    }
    g.restore();
    ell(g, x, y, r * 0.95, r * 0.85, kind === 'bone' ? '#d8d2c0' : col, 0.9);
    return;
  }
  ell(g, x, y, r, r * 0.92, rad(g, col, x, y, r * 1.2, 0.35, -0.2), 0.9);
}
/** 靴（足先は右向き） */
export function shoe(g, x, y, s, col, kind = 'boot', back = false) {
  const c = back ? shade(col, -0.22) : col;
  if (kind === 'bare') { ell(g, x + s * 0.5, y - s * 0.4, s * 1.05, s * 0.55, c, 0.9); return; }
  if (kind === 'sabaton') {
    pl(g, [x - s * 0.9, y - s * 1.3, x + s * 0.6, y - s * 1.3, x + s * 2, y - s * 0.4, x + s * 2.1, y, x - s * 1.0, y]);
    fo(g, lin(g, c, x, y - s * 1.3, x, y), 0.9);
    g.strokeStyle = rgba('#000000', 0.3); g.lineWidth = 0.5; g.beginPath(); g.moveTo(x + s * 0.4, y - s * 1.1); g.lineTo(x + s * 0.8, y - s * 0.1); g.stroke();
    return;
  }
  if (kind === 'claw') {
    pl(g, [x - s * 0.9, y - s * 1.4, x + s * 0.6, y - s * 1.2, x + s * 2.4, y - s * 0.2, x + s * 2.8, y + s * 0.2, x + s * 1.6, y, x - s, y]);
    fo(g, lin(g, c, x, y - s, x, y), 0.9);
    return;
  }
  // boot / shoe / sandal
  g.beginPath(); g.moveTo(x - s * 0.9, y - s * 1.2); g.lineTo(x + s * 0.5, y - s * 1.2);
  g.quadraticCurveTo(x + s * 2, y - s * 0.9, x + s * 2.1, y - s * 0.1); g.lineTo(x + s * 2, y); g.lineTo(x - s * 1, y); g.closePath();
  fo(g, lin(g, c, x, y - s * 1.2, x, y, 0.25, -0.3), 0.9);
  g.fillStyle = rgba('#000000', 0.35); g.fillRect(x - s, y - s * 0.28, s * 3, s * 0.28);
}

// ------------------------------------------------------------
// 顔（頭の半径を 1 とした正規化座標。顔は右向きの 3/4）
// ------------------------------------------------------------
const JAW = {
  oval: [0.95, 0.55, 0.32, 1.06, -0.62, 0.95],
  sharp: [0.86, 0.58, 0.38, 1.14, -0.55, 0.92],
  square: [1.02, 0.78, 0.38, 1.03, -0.86, 0.96],
  long: [0.84, 0.78, 0.32, 1.2, -0.6, 1.06],
};
export function headPath(g, shape) {
  g.beginPath();
  if (shape === 'round') { g.ellipse(0, 0.02, 1, 0.98, 0, 0, TAU); return; }
  if (shape === 'child') { g.ellipse(0, 0.05, 1.04, 0.97, 0, 0, TAU); return; }
  const J = JAW[shape] || JAW.oval;
  g.moveTo(-1, 0.05); g.arc(0, 0, 1, Math.PI, 0);
  g.bezierCurveTo(1, J[1] * 0.6, J[0], J[1], J[2], J[3]);
  g.bezierCurveTo(J[2] - 0.45, J[3] + 0.02, J[4], J[5], -1, 0.15);
  g.closePath();
}
/** 目の1つ分。x,y は中心、w は半幅、h は高さ、far は奥側の目（細く描く） */
export function eye(g, x, y, w, h, style, col, state, far, u) {
  if (far) w *= 0.8;
  const hh = h / 2;
  if (state === 'shut' || state === 'blink' || (style === 'closed' && state !== 'hurt')) {
    g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + hh * (state === 'blink' ? 0.5 : 0.9), x + w, y);
    g.strokeStyle = OUT; g.lineWidth = 1.7 * u; g.stroke();
    return;
  }
  if (state === 'hurt') {
    g.strokeStyle = OUT; g.lineWidth = 1.7 * u; g.beginPath();
    const s = far ? -1 : 1;
    g.moveTo(x - w * 0.8 * s, y - hh * 0.7); g.lineTo(x + w * 0.6 * s, y); g.lineTo(x - w * 0.8 * s, y + hh * 0.7);
    g.stroke();
    return;
  }
  if (style === 'glow') {
    glow(g, x, y, w * 2.8, col, 0.75);
    ell(g, x, y, w * 0.95, hh * 0.6, '#ffffff'); ell(g, x, y, w * 0.95, hh * 0.6, rgba(col, 0.55));
    return;
  }
  if (style === 'narrow') {
    ell(g, x, y, w * 0.55, hh * 0.55, '#1a1220');
    ell(g, x - w * 0.15, y - hh * 0.2, w * 0.18, hh * 0.18, '#ffffff');
    return;
  }
  // 目尻（外側）と目頭（内側）。手前の目は右が内側、奥の目は左が内側
  const xi = far ? x - w : x + w, xo = far ? x + w : x - w, dx = xi - xo;
  let tOut = -hh * 0.5, tIn = -hh * 0.45, peak = -hh * 1.1, bot = hh * 0.95;
  if (style === 'big') { peak = -hh * 1.2; bot = hh * 1.05; }
  if (style === 'sharp') { peak = -hh * 0.92; tOut = -hh * 0.85; tIn = -hh * 0.15; bot = hh * 0.8; }
  if (style === 'fierce') { peak = -hh * 0.82; tOut = -hh * 0.78; tIn = hh * 0.02; bot = hh * 0.85; }
  if (style === 'calm') { peak = -hh * 0.42; tOut = -hh * 0.18; tIn = -hh * 0.1; bot = hh * 0.9; }
  if (style === 'cat') { tOut = -hh * 0.95; tIn = -hh * 0.15; peak = -hh * 1.0; }
  if (state === 'fierce' && style !== 'fierce' && style !== 'sharp') { tIn += hh * 0.45; peak += hh * 0.3; }
  const top = () => { g.moveTo(xo, y + tOut); g.bezierCurveTo(xo + dx * 0.22, y + peak, xo + dx * 0.72, y + peak, xi, y + tIn); };
  g.save();
  g.beginPath(); top();
  g.bezierCurveTo(xi - dx * 0.12, y + bot * 0.85, xo + dx * 0.3, y + bot * 1.12, xo, y + tOut);
  g.closePath();
  g.fillStyle = '#ffffff'; g.fill();
  g.clip();
  // 虹彩・瞳孔・光
  const ix = x + dx * 0.06, iy = y + hh * 0.1, rx = w * 0.74, ry = hh * 1.0;
  const gr = g.createLinearGradient(0, iy - ry, 0, iy + ry);
  gr.addColorStop(0, shade(col, -0.42)); gr.addColorStop(0.45, col); gr.addColorStop(1, shade(col, 0.55));
  ell(g, ix, iy, rx, ry, gr);
  g.strokeStyle = rgba(shade(col, -0.7), 0.8); g.lineWidth = 0.7 * u; g.beginPath(); g.ellipse(ix, iy, rx, ry, 0, 0, TAU); g.stroke();
  if (style === 'cat') ell(g, ix, iy + ry * 0.05, rx * 0.2, ry * 0.8, '#120a10');
  else ell(g, ix, iy + ry * 0.08, rx * 0.46, ry * 0.5, shade(col, -0.75));
  ell(g, ix - rx * 0.32 * (far ? -1 : 1), iy - ry * 0.4, rx * 0.4, ry * 0.3, '#ffffff');
  ell(g, ix + rx * 0.38 * (far ? -1 : 1), iy + ry * 0.4, rx * 0.17, ry * 0.12, rgba('#ffffff', 0.85));
  g.fillStyle = rgba(shade(col, -0.7), 0.2); g.fillRect(ix - rx * 1.5, y + peak - hh, rx * 3, hh * 0.85);
  g.restore();
  // 上まぶたの太い線と目尻の跳ね
  g.strokeStyle = OUT; g.lineCap = 'round';
  g.lineWidth = (style === 'sharp' || style === 'fierce' ? 1.6 : 1.35) * u;
  g.beginPath(); top(); g.stroke();
  if (style === 'big' || style === 'calm' || style === 'cat') {
    g.fillStyle = OUT; g.beginPath(); g.moveTo(xo + dx * 0.15, y + tOut + (peak - tOut) * 0.4); g.lineTo(xo - dx * 0.16, y + tOut - hh * 0.25); g.lineTo(xo + dx * 0.02, y + tOut + hh * 0.18); g.closePath(); g.fill();
  }
  g.lineWidth = 0.55 * u; g.beginPath(); g.moveTo(xo + dx * 0.1, y + bot * 0.55); g.quadraticCurveTo(xo + dx * 0.3, y + bot * 0.85, xo + dx * 0.55, y + bot * 0.82); g.strokeStyle = rgba('#1a1020', 0.6); g.stroke();
}
/** 口 */
export function mouth(g, x, y, kind, u, s = 1) {
  g.strokeStyle = OUT; g.lineWidth = 1.2 * u;
  switch (kind) {
    case 'grin':
      g.beginPath(); g.moveTo(x - 0.16 * s, y - 0.03); g.quadraticCurveTo(x, y + 0.02, x + 0.17 * s, y - 0.05); g.quadraticCurveTo(x + 0.02, y + 0.17 * s, x - 0.16 * s, y - 0.03); g.closePath();
      g.fillStyle = '#8a2a3a'; g.fill();
      g.save(); g.clip(); g.fillStyle = '#ffffff'; g.fillRect(x - 0.2, y - 0.08, 0.4, 0.1); g.restore();
      g.lineWidth = 1.0 * u; g.stroke(); break;
    case 'open':
      g.beginPath(); g.ellipse(x, y + 0.02, 0.09 * s, 0.08 * s, 0, 0, TAU); g.fillStyle = '#a83a48'; g.fill(); g.stroke(); break;
    case 'fang':
      g.beginPath(); g.moveTo(x - 0.14 * s, y); g.quadraticCurveTo(x, y + 0.06 * s, x + 0.16 * s, y - 0.05); g.stroke();
      g.beginPath(); g.moveTo(x + 0.05, y + 0.02); g.lineTo(x + 0.08, y + 0.11); g.lineTo(x + 0.11, y + 0.01); g.fillStyle = '#ffffff'; g.fill(); break;
    case 'cat':
      g.beginPath(); g.moveTo(x - 0.13, y - 0.02); g.quadraticCurveTo(x - 0.065, y + 0.08, x, y); g.quadraticCurveTo(x + 0.065, y + 0.08, x + 0.13, y - 0.02); g.stroke(); break;
    case 'smirk':
      g.beginPath(); g.moveTo(x - 0.1 * s, y + 0.02); g.quadraticCurveTo(x + 0.06, y + 0.05, x + 0.16 * s, y - 0.06); g.stroke(); break;
    case 'flat':
      g.beginPath(); g.moveTo(x - 0.08 * s, y + 0.01); g.lineTo(x + 0.1 * s, y); g.stroke(); break;
    case 'frown':
      g.beginPath(); g.moveTo(x - 0.1 * s, y + 0.04); g.quadraticCurveTo(x, y - 0.03, x + 0.12 * s, y + 0.04); g.stroke(); break;
    case 'none': break;
    default: // smile
      g.beginPath(); g.moveTo(x - 0.12 * s, y - 0.01); g.quadraticCurveTo(x, y + 0.08 * s, x + 0.13 * s, y - 0.02); g.stroke();
  }
}
/** 眉 */
export function brow(g, x, y, kind, far, u, col) {
  if (!kind || kind === 'none') return;
  const s = far ? -1 : 1;
  g.strokeStyle = col || OUT; g.lineCap = 'round';
  if (kind === 'thick') { g.lineWidth = 3 * u; g.beginPath(); g.moveTo(x - 0.16 * s, y + 0.02); g.lineTo(x + 0.16 * s, y + 0.05 * s); g.stroke(); }
  else if (kind === 'angry') { g.lineWidth = 1.6 * u; g.beginPath(); g.moveTo(x - 0.17 * s, y - 0.05); g.lineTo(x + 0.16 * s, y + 0.07); g.stroke(); }
  else if (kind === 'worried') { g.lineWidth = 1.4 * u; g.beginPath(); g.moveTo(x - 0.15 * s, y + 0.04); g.lineTo(x + 0.15 * s, y - 0.05); g.stroke(); }
  else { g.lineWidth = 1.3 * u; g.beginPath(); g.moveTo(x - 0.15, y + 0.02); g.quadraticCurveTo(x, y - 0.05, x + 0.15, y + 0.01); g.stroke(); }
}

// ------------------------------------------------------------
// 衣装の汎用部品
// ------------------------------------------------------------
/** 胴の輪郭。chest は胸の前への張り出し */
export function torsoPath(g, T, S, W, H, chest = 0.6, neck = 0.32) {
  g.beginPath();
  g.moveTo(-S * neck, -T - 0.6);
  g.quadraticCurveTo(-S * 0.75, -T - 0.4, -S, -T + 1.6);
  g.quadraticCurveTo(-S * 1.02, -T + 4.5, -S * 0.88, -T + 6);
  g.quadraticCurveTo(-W * 1.02, -T * 0.45, -W, -T * 0.32);
  g.quadraticCurveTo(-H * 1.06, -T * 0.12, -H, 0.6);
  g.lineTo(H, 0.6);
  g.quadraticCurveTo(H * 1.06, -T * 0.12, W, -T * 0.32);
  g.quadraticCurveTo(W * 1.02 + chest, -T * 0.62, S * 0.88 + chest * 0.5, -T + 6);
  g.quadraticCurveTo(S * 1.02, -T + 4.5, S, -T + 1.6);
  g.quadraticCurveTo(S * 0.75, -T - 0.4, S * neck, -T - 0.6);
  g.closePath();
}
/** スカート・ローブ・ドレス。top は腰の高さ（負）、len は裾までの長さ、flare は裾の広がり */
export function skirt(g, c, o) {
  const top = o.top, len = o.len, w0 = o.w0, fl = o.flare, wind = (c.wind || 0) + (c.sway || 0) * 0.3;
  const bot = top + len, sw = -wind * (o.trail || 2.5);
  const n = o.scallop || 0;
  g.beginPath();
  g.moveTo(-w0, top);
  g.quadraticCurveTo(-fl * 0.9 + sw * 0.3, top + len * 0.55, -fl + sw, bot);
  if (n) {
    for (let i = 0; i < n; i++) {
      const x0 = -fl + sw + (2 * fl) * (i / n), x1 = -fl + sw + (2 * fl) * ((i + 1) / n);
      g.quadraticCurveTo((x0 + x1) / 2, bot + (o.scallopD || 2.2), x1, bot);
    }
  } else if (o.jag) {
    for (let i = 1; i <= o.jag; i++) { const x = -fl + sw + (2 * fl) * (i / o.jag); g.lineTo(x - fl / o.jag, bot + (i % 2 ? o.jagD || 3 : -1)); g.lineTo(x, bot); }
  } else g.quadraticCurveTo(sw, bot + (o.curve || 1.6), fl + sw * 0.6, bot);
  g.quadraticCurveTo(fl * 0.9 + sw * 0.2, top + len * 0.55, w0, top);
  g.closePath();
  fo(g, lin(g, o.col, -fl, top, fl, bot, 0.25, -0.4), 1.1);
  if (o.folds !== 0) {
    g.strokeStyle = rgba('#000000', 0.18); g.lineWidth = 0.7;
    const k = o.folds || 3;
    for (let i = 1; i <= k; i++) {
      const t = i / (k + 1), xt = -w0 + 2 * w0 * t, xb = -fl + sw + 2 * fl * t;
      g.beginPath(); g.moveTo(xt, top + 1.5); g.quadraticCurveTo((xt + xb) / 2, top + len * 0.6, xb, bot - 0.8); g.stroke();
    }
  }
  if (o.hem) { // 裾の飾り帯
    g.save(); g.beginPath(); g.moveTo(-fl + sw - 1, bot - o.hemW); g.lineTo(fl + sw + 1, bot - o.hemW); g.lineTo(fl + sw + 1, bot + 4); g.lineTo(-fl + sw - 1, bot + 4); g.closePath();
    g.clip();
    g.beginPath();
    g.moveTo(-w0, top);
    g.quadraticCurveTo(-fl * 0.9 + sw * 0.3, top + len * 0.55, -fl + sw, bot);
    if (n) { for (let i = 0; i < n; i++) { const x0 = -fl + sw + (2 * fl) * (i / n), x1 = -fl + sw + (2 * fl) * ((i + 1) / n); g.quadraticCurveTo((x0 + x1) / 2, bot + (o.scallopD || 2.2), x1, bot); } }
    else g.quadraticCurveTo(sw, bot + (o.curve || 1.6), fl + sw * 0.6, bot);
    g.quadraticCurveTo(fl * 0.9 + sw * 0.2, top + len * 0.55, w0, top); g.closePath();
    g.fillStyle = o.hem; g.fill();
    g.restore();
  }
}
/** マント（背面）。肩の線から垂れ下がり、風でなびく */
export function cape(g, c, o) {
  const T = c.T, S = c.S, wind = (c.wind || 0) * 1.0 + (c.sway || 0) * 0.15;
  const top = -T + (o.dy || 1), len = o.len, w = o.w || S * 1.2;
  const bx = -wind * (o.flow || 9) - 1, by = top + len - wind * (o.lift || 3);
  g.beginPath();
  g.moveTo(S * 0.6, top);
  g.quadraticCurveTo(-S * 0.2, top - 1, -S * 0.85, top + 0.5);
  g.quadraticCurveTo(-w * 0.9 + bx * 0.4, top + len * 0.5, -w + bx, by);
  if (o.tatter) {
    const n = o.tatter, x0 = -w + bx, x1 = w * 0.55 + bx * 0.6;
    for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * (i / n); g.lineTo(x - (x1 - x0) / n * 0.5, by + (i % 2 ? 4 : -1.5) + Math.sin(i * 1.7) * 1.2); g.lineTo(x, by - (i % 3 === 0 ? 1.5 : 0)); }
  } else g.quadraticCurveTo(bx * 0.6, by + 2.5, w * 0.55 + bx * 0.6, by - 0.5);
  g.quadraticCurveTo(S * 0.4 + bx * 0.2, top + len * 0.5, S * 0.6, top);
  g.closePath();
  fo(g, lin(g, o.col, -w, top, w, by, 0.1, -0.45), 1.1);
  if (o.lining) { // 裏地の見え
    g.beginPath(); g.moveTo(-w + bx + 1, by - 1); g.quadraticCurveTo(-w * 0.7 + bx * 0.5, top + len * 0.55, -S * 0.7, top + 2); g.lineTo(-S * 0.9, top + 1.5);
    g.quadraticCurveTo(-w * 0.9 + bx * 0.4, top + len * 0.5, -w + bx, by); g.closePath(); g.fillStyle = o.lining; g.fill();
  }
  if (o.trim) { g.strokeStyle = o.trim; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-w + bx + 0.5, by - 0.8); g.quadraticCurveTo(bx * 0.6, by + 1.7, w * 0.55 + bx * 0.6, by - 1.3); g.stroke(); }
  g.strokeStyle = rgba('#000000', 0.2); g.lineWidth = 0.7;
  for (let i = 1; i <= 2; i++) { const t = i / 3; g.beginPath(); g.moveTo(-S * 0.8 + S * 1.2 * t, top + 2); g.quadraticCurveTo(-w * 0.6 + w * t + bx * 0.4, top + len * 0.6, -w + bx + (w * 1.55) * t, by - 1); g.stroke(); }
}
/** 羽毛の翼（片翼）。s=+1 で前（右）、-1 で後ろ（左）。flap は 0..1 */
export function featherWing(g, x, y, s, size, o) {
  const n = o.n || 6, flap = o.flap || 0, up = o.up === undefined ? 0.55 : o.up;
  const a0 = -Math.PI / 2 - s * (up + flap * 0.35);
  g.save(); g.translate(x, y); g.scale(s, 1);
  const rot = -(up + flap * 0.35);
  // 腕骨（翼の上縁）
  const ex = Math.cos(rot) * size * 0.55, ey = Math.sin(rot) * size * 0.55 - size * 0.25;
  const tx = ex + size * 0.5, ty = ey - size * 0.2 + flap * size * 0.15;
  // 羽根（後ろの長い列）
  for (let i = n - 1; i >= 0; i--) {
    const t = i / (n - 1);
    const bx = ex * t * 1.1 + tx * (1 - t) * 0, by = ey * t;
    const px = (1 - t) * tx + t * ex * 0.6, py = (1 - t) * ty + t * ey * 0.6;
    const L = size * (0.55 + (1 - t) * 0.6) * (o.len || 1);
    const ang = Math.atan2(py - 0, px - 0) + 0.9 + t * 0.75;
    const fx = px + Math.cos(ang) * L, fy = py + Math.sin(ang) * L;
    g.beginPath(); lock(g, px, py, (px + fx) / 2 + 1.2, (py + fy) / 2 - 0.5, fx, fy, size * 0.2);
    g.fillStyle = i % 2 ? o.col : (o.col2 || shade(o.col, -0.12)); g.fill(); g.strokeStyle = o.edge || OUT; g.lineWidth = 0.7; g.stroke();
    if (o.tip) { g.beginPath(); g.arc(fx, fy, size * 0.05, 0, TAU); g.fillStyle = o.tip; g.fill(); }
    void bx; void by;
  }
  // 雨覆（上の短い羽根）
  g.beginPath();
  g.moveTo(0, 0); g.quadraticCurveTo(ex * 0.6, ey - size * 0.12, tx, ty);
  g.quadraticCurveTo(ex * 0.9 + size * 0.1, ey + size * 0.3, size * 0.15, size * 0.32);
  g.closePath(); fo(g, lin(g, o.col, 0, ty, tx, size * 0.3, 0.35, -0.15), 0.9);
  g.strokeStyle = rgba(o.edge2 || '#c8b8e0', 0.6); g.lineWidth = 0.6;
  for (let k = 1; k <= 3; k++) { g.beginPath(); g.moveTo(size * 0.1 * k, size * 0.05 * k); g.quadraticCurveTo(ex * 0.6 + k, ey * 0.6 + k * 2, tx * (0.5 + k * 0.12), ty + size * 0.12 * k); g.stroke(); }
  g.restore();
  void a0;
}
/** 蝙蝠・悪魔の翼（片翼） */
export function demonWing(g, x, y, s, size, o) {
  const flap = o.flap || 0;
  g.save(); g.translate(x, y); g.scale(s, 1); g.rotate(-flap * 0.35);
  const fingers = [[0.2, -1.05], [0.75, -0.85], [1.05, -0.35], [0.95, 0.25]];
  const hx = size * 0.35, hy = -size * 0.55;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(hx, hy);
  fingers.forEach(([fx, fy], i) => {
    const px = fx * size, py = fy * size;
    if (i === 0) g.lineTo(px, py);
    else { const prev = fingers[i - 1]; g.quadraticCurveTo((prev[0] * size + px) / 2 - size * 0.05, (prev[1] * size + py) / 2 + size * 0.22, px, py); }
  });
  g.quadraticCurveTo(size * 0.5, size * 0.1, 0, size * 0.18);
  g.closePath();
  fo(g, lin(g, o.col, 0, -size, size, size * 0.3, 0.15, -0.4), 1);
  if (o.tear) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(size * 0.62, -size * 0.35, size * 0.06, size * 0.1, 0.5, 0, TAU); g.fill(); }
  for (const [fx, fy] of fingers) band(g, [hx, hy, fx * size, fy * size], size * 0.045, o.bone || shade(o.col, -0.3), 0.9);
  band(g, [0, 0, hx, hy], size * 0.07, o.bone || shade(o.col, -0.3), 1);
  ell(g, hx, hy, size * 0.06, size * 0.06, o.claw || '#e8e0e8', 0.7);
  g.restore();
}
/** 光輪 */
export function halo(g, x, y, rx, ry, col, w = 1.6) {
  g.save();
  g.strokeStyle = rgba(col, 0.35); g.lineWidth = w * 3; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.stroke();
  g.strokeStyle = rgba('#ffffff', 0.8); g.lineWidth = w * 0.4; g.stroke();
  g.restore();
}
/** 肩当て */
export function pauldron(g, x, y, r, col, o = {}) {
  g.beginPath(); g.ellipse(x, y, r * 1.05, r * 0.8, o.rot || 0, Math.PI * 1.05, Math.PI * 2.1);
  g.quadraticCurveTo(x + r * 0.2, y + r * 0.9, x - r, y + r * 0.25); g.closePath();
  fo(g, lin(g, col, x - r, y - r, x + r, y + r, 0.45, -0.35), 1);
  if (o.trim) { g.strokeStyle = o.trim; g.lineWidth = 0.9; g.beginPath(); g.ellipse(x, y, r * 0.8, r * 0.6, o.rot || 0, Math.PI * 1.1, Math.PI * 2); g.stroke(); }
  if (o.spikes) for (let i = 0; i < o.spikes; i++) { const a = Math.PI * (1.15 + i * 0.7 / Math.max(1, o.spikes - 1)); const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.8; pl(g, [px - r * 0.18, py + 0.5, px + Math.cos(a) * r * 0.7, py + Math.sin(a) * r * 0.7, px + r * 0.18, py + 0.5]); fo(g, o.spikeCol || '#d8d8e8', 0.7); }
}
