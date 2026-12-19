// =============================================================
// キャラクター個別デザイン（N・R）
//   ミナ・クロ・テトラ（N）／セイラ・ダンテ・ユキ・フェイ・ボルグ（R）
//   座標：胴のフックは腰が原点（x が前、y が下）。頭のフックは頭の半径 = 1。
// =============================================================
import {
  OUT, TAU, shade, rgba, lin, rad, fo, smooth, pl, lock, band, ell, glow, sparkle, star, gem,
  skirt, cape, pauldron,
  body, clipBody, belt, ribbon, hairGrad, cap, locks, shine, wv, longHair, himeBangs, braid,
  snowflake, bolt, catEar, quiver,
} from './charKit.js';

// ------------------------------------------------------------
// N ミナ：見習い魔術師。とても大きな折れた三角帽子・ツインテール・縞の靴下
// ------------------------------------------------------------
const MINA_HAT = '#4a1a62';
const mina = {
  body: { hr: 11, torso: 9.5, leg: 10.5, sh: 5, wa: 4.2, hip: 4.8, aw: 2.8, lw: 3, arm: 9.6, neck: 0.6 },
  face: { shape: 'round', eyes: 'round', mouth: 'fang', brow: 'soft', blush: true, ey: 0.3 },
  stance: 'castReady', motion: 'cast', weapon: 'w_staff_0', wScale: 1.05,
  hero: { fh: [0.6, -0.3], wa: 0.3, bh: [-0.5, 0.2], ff: [0.3, 0.1], bf: [-0.22, 0], lean: -0.04 },
  legs: { kind: 'stripe', col: '#7b2d8b', stripe: '#f2c14e', boot: '#5a2a1a', bootH: 0.28 },
  arms: { col: '#7b2d8b', puff: 1.15, cuff: '#f2c14e' },
  hairBack(g, c) { // ツインテール（左右の高い位置から跳ねる）
    const d = wv(c, 0.5), b = (c.sway || 0) * 0.08, hc = c.col.hair;
    const tail = (pts, w0) => ribbon(g, pts, w0, 0.18, hairGrad(g, hc, -0.6, 2.8), 1.1 * c.u);
    tail([0.6, -0.75, 1.1, -0.5, 1.25 + d * 0.3, 0.3 + b, 1.05 + d * 0.6, 1.2, 1.2 + d, 2.0 + b], 0.7);
    tail([-0.75, -0.55, -1.4, -0.25, -1.75 + d * 0.3, 0.6 + b, -1.55 + d * 0.6, 1.5, -1.8 + d, 2.4 + b], 0.82);
    for (const [x, y] of [[-0.85, -0.55], [0.68, -0.72]]) { ell(g, x, y, 0.2, 0.16, '#f2c14e', 0.8 * c.u); }
  },
  torso(g, c) {
    const o = { chest: 0.3 };
    body(g, c, c.col.out, o);
    clipBody(g, c, () => {
      band(g, [1.4, -c.T, 1.4, 0], 1.0, '#f2c14e', 0.6);
      for (const y of [-c.T * 0.7, -c.T * 0.45]) ell(g, 2.4, y, 0.6, 0.6, '#f2c14e', 0.6);
    }, o);
    // 小さなケープ襟
    pl(g, [-c.S * 1.05, -c.T + 1.4, -c.S * 0.5, -c.T - 0.8, c.S * 0.4, -c.T - 0.8, c.S * 1.0 + 0.6, -c.T + 1.2, c.S * 0.7, -c.T + 3.8, 0.6, -c.T + 2.6, -c.S * 0.8, -c.T + 3.8]);
    fo(g, lin(g, '#4a1a62', 0, -c.T, 0, -c.T + 4), 1);
    g.strokeStyle = '#f2c14e'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-c.S * 0.8, -c.T + 3.6); g.lineTo(0.6, -c.T + 2.4); g.lineTo(c.S * 0.7, -c.T + 3.6); g.stroke();
    // 大きなリボン
    for (const s of [-1, 1]) { pl(g, [1.0, -c.T + 0.8, 1.0 + s * 3.2, -c.T - 1, 1.0 + s * 3, -c.T + 2.8]); fo(g, lin(g, '#e8553a', 0, -c.T - 1, 0, -c.T + 3), 0.8); }
    ell(g, 1.0, -c.T + 0.9, 1.0, 1.0, '#ff7a4a', 0.7);
    belt(g, c, -c.T * 0.32, '#4a1a62', 1.6, '#f2c14e');
  },
  lowerFront(g, c) {
    skirt(g, c, { top: -c.T * 0.3, len: c.T * 0.3 + c.leg * 0.42, w0: c.W, flare: c.H + 3.2, col: c.col.out, hem: '#f2c14e', hemW: 1.0, folds: 3 });
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.4, -1.12, -0.3, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.05, 0.2, 0.75, -0.12, 0.45, -0.02, 0.2, -0.2, -0.15, -0.05, -0.45, -0.2, -0.72, 0.4]);
    locks(g, c, c.col.hair, [[0.9, -0.3, 1.15, 0.3, 0.98, 0.78, 0.34], [-0.85, -0.2, -1.0, 0.35, -0.85, 0.78, 0.3]]);
  },
  headwear(g, c) { // 折れた大きな三角帽子
    const u = c.u, s = (c.sway || 0) * 0.05;
    ell(g, 0.0, -0.66, 1.85, 0.4, lin(g, MINA_HAT, -1.8, -1, 1.8, -0.3), 1.2 * u, -0.1);
    g.beginPath();
    g.moveTo(-0.9, -0.74);
    g.quadraticCurveTo(-0.6, -1.45, -0.45, -2.0);
    g.quadraticCurveTo(-0.7 + s, -2.45, -1.5 + s, -2.55);
    g.quadraticCurveTo(-0.45 + s, -2.62, -0.05, -2.1);
    g.quadraticCurveTo(0.45, -1.45, 0.95, -0.82);
    g.closePath();
    fo(g, lin(g, '#5a2270', -0.9, -2.5, 0.9, -0.7, 0.3, -0.4), 1.2 * u);
    // 帯とバックル
    g.save(); g.clip(); g.fillStyle = '#e8553a'; g.fillRect(-1.2, -1.08, 2.4, 0.3); g.restore();
    g.strokeStyle = OUT; g.lineWidth = 0.8 * u; g.beginPath(); g.moveTo(-0.82, -0.8); g.quadraticCurveTo(0.05, -0.68, 0.9, -0.86); g.stroke();
    pl(g, [0.12, -1.12, 0.46, -1.12, 0.46, -0.78, 0.12, -0.78]); fo(g, '#f2c14e', 0.8 * u);
    pl(g, [0.2, -1.04, 0.38, -1.04, 0.38, -0.86, 0.2, -0.86]); fo(g, '#e8553a', 0);
    // 継ぎ当て
    pl(g, [-0.42, -1.62, -0.12, -1.66, -0.1, -1.36, -0.44, -1.34]); fo(g, '#7b3a9a', 0.7 * u);
    g.strokeStyle = rgba('#f2c14e', 0.9); g.lineWidth = 0.4 * u; g.setLineDash([0.06, 0.06]); g.beginPath(); g.rect(-0.38, -1.6, 0.24, 0.22); g.stroke(); g.setLineDash([]);
    // 先端の炎の飾り
    const tx = -1.5 + s, ty = -2.55;
    glow(g, tx, ty + 0.25, 0.5, '#ff8a3d', 0.6);
    g.beginPath(); lock(g, tx, ty + 0.45, tx - 0.15, ty + 0.15, tx + 0.05, ty - 0.2, 0.3); fo(g, '#ffb24a', 0.7 * u);
  },
  fx(g, c) {
    if (c.P.cast > 0) for (let i = 0; i < 3; i++) { const t = (c.f * 0.3 + i * 0.33) % 1; g.fillStyle = rgba('#ff8a3d', 0.8 * (1 - t)); g.fillRect(8 + i * 3, -c.T - 6 - t * 12, 1.2, 1.2); }
  },
  box: [100, 104, 90],
};

// ------------------------------------------------------------
// N クロ：野良猫の盗賊。猫耳フード・尻尾・低い構えの二刀短剣
// ------------------------------------------------------------
const KURO_PURPLE = '#8a5cf0';
const kuro = {
  body: { hr: 10, torso: 10.5, leg: 12, sh: 5.4, wa: 4, hip: 4.6, aw: 2.7, lw: 3.1, arm: 11 },
  face: {
    shape: 'oval', eyes: 'cat', mouth: 'cat', brow: 'soft',
    marks(g, c) { g.strokeStyle = rgba('#3a2a3a', 0.6); g.lineWidth = 0.7 * c.u; for (const y of [0.52, 0.62]) { g.beginPath(); g.moveTo(0.78, y); g.lineTo(0.98, y - 0.03); g.stroke(); } },
  },
  stance: 'crouch', motion: 'stab', weapon: 'w_dagger_1', weapon2: 'w_dagger_0',
  hero: { fh: [0.7, 0.3], wa: 2.2, bh: [-0.5, 0.5], wb: 2.6, ff: [0.5, 0], bf: [-0.46, 0.08], lean: 0.24, drop: 0.2 },
  legs: { kind: 'shorts', col: '#2a2a3a', under: '#3a3446', boot: '#1a1a24', bootH: 0.42, cuff: KURO_PURPLE },
  arms: { col: '#2a2a3a', cuff: KURO_PURPLE, puff: 1.05 },
  back(g, c) {
    cape(g, c, { len: c.T * 0.7, w: c.S * 1.3, col: '#1a1a24', tatter: 5, flow: 6, dy: 0.5 });
    // 尻尾（S 字に立ち上がる）
    const s = (c.sway || 0) * 1.5, w = wv(c, 2);
    ribbon(g, [-c.H * 0.6, -1, -8, 2, -13 + w * 0.3, -1 + s, -15 + w * 0.6, -7 + s, -12 + w, -11 + s * 1.4], 2.8, 1.6, lin(g, '#22222e', -12, -12, -4, 0), 1);
    const tx = -12 + w, ty = -11 + s * 1.4;
    ell(g, tx, ty, 1.5, 1.2, KURO_PURPLE, 0.8);
  },
  hairBack(g, c) { locks(g, c, c.col.hair, [[-0.7, 0.1, -1.05, 0.5, -1.0, 0.85, 0.4]]); },
  headBack(g, c) { // フード
    smooth(g, [-1.25, 1.0, -1.42, -0.05, -1.15, -0.95, -0.2, -1.35, 0.75, -1.15, 1.22, -0.5, 1.25, 0.15]);
    fo(g, lin(g, '#2a2a3a', -1, -1.3, 1, 1), 1.2 * c.u);
  },
  torso(g, c) {
    const o = { chest: 0.3 };
    body(g, c, c.col.out, o);
    clipBody(g, c, () => {
      band(g, [1.2, -c.T, 1.0, 0], 0.7, KURO_PURPLE, 0.5); // 前のファスナー
      band(g, [-c.S, -c.T + 3, c.W + 1, -c.T * 0.35], 1.5, '#4a3a2a', 0.8);
    }, o);
    belt(g, c, -c.T * 0.28, '#3a2a20', 1.8, '#b8b8c8');
    for (const x of [-c.W * 0.7, c.W * 0.4]) { pl(g, [x - 1.3, -c.T * 0.28 + 1.6, x + 1.3, -c.T * 0.28 + 1.6, x + 1.2, -c.T * 0.28 + 4.4, x - 1.2, -c.T * 0.28 + 4.4]); fo(g, '#5a4430', 0.8); }
    // 首元のスカーフ
    ell(g, 0.6, -c.T - 0.2, c.S * 0.62, 1.7, lin(g, KURO_PURPLE, 0, -c.T - 2, 0, -c.T + 1.4), 1);
    const w = wv(c, 4);
    ribbon(g, [-1, -c.T, -4, -c.T + 1, -7 + w, -c.T + 0.5 - (c.wind || 0) * 2], 2, 1.2, KURO_PURPLE, 0.9);
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-0.95, 0.3, -1.0, -0.3, -0.72, -0.86, -0.05, -1.05, 0.7, -0.92, 1.02, -0.4, 1.0, 0.1, 0.62, -0.18, 0.2, 0.0, -0.1, -0.24, -0.5, -0.1, -0.7, 0.32]);
    locks(g, c, c.col.hair, [[0.5, -0.5, 0.66, -0.1, 0.5, 0.1, 0.3], [0.1, -0.55, 0.24, -0.18, 0.12, 0.08, 0.26]]);
  },
  headwear(g, c) { // フードの縁と猫耳
    const u = c.u;
    catEar(g, c, -0.55, -1.05, -0.45, '#2a2a3a', '#6a4ab0');
    catEar(g, c, 0.45, -1.15, 0.25, '#2a2a3a', '#6a4ab0');
    g.beginPath();
    g.moveTo(-1.25, 0.95); g.quadraticCurveTo(-1.42, -0.55, -0.4, -1.3); g.quadraticCurveTo(0.7, -1.42, 1.22, -0.55); g.quadraticCurveTo(1.32, -0.2, 1.15, 0.1);
    g.lineTo(0.98, -0.1); g.quadraticCurveTo(1.0, -0.72, 0.38, -0.98); g.quadraticCurveTo(-0.55, -1.02, -0.92, -0.25); g.quadraticCurveTo(-1.0, 0.45, -0.85, 1.0); g.closePath();
    fo(g, lin(g, '#33334a', -1, -1.3, 1, 1), 1.2 * u);
    g.strokeStyle = KURO_PURPLE; g.lineWidth = 0.7 * u; g.beginPath(); g.moveTo(-0.92, 0.9); g.quadraticCurveTo(-1.02, -0.3, -0.38, -1.06); g.quadraticCurveTo(0.6, -1.12, 1.05, -0.4); g.stroke();
  },
  box: [100, 84, 72],
};

// ------------------------------------------------------------
// N テトラ：村の弓手。そばかす・高いポニーテール・矢筒・革の小手
// ------------------------------------------------------------
const tetra = {
  body: { hr: 9.8, torso: 12, leg: 14.5, sh: 6, wa: 4.3, hip: 5, aw: 2.9, lw: 3.3 },
  face: {
    shape: 'oval', eyes: 'round', mouth: 'smile', brow: 'soft',
    marks(g, c) { g.fillStyle = rgba('#b8703a', 0.75); for (const [x, y] of [[-0.25, 0.55], [-0.12, 0.6], [-0.02, 0.53], [0.62, 0.56], [0.72, 0.6], [0.8, 0.53]]) { g.beginPath(); g.arc(x, y, 0.035, 0, TAU); g.fill(); } },
  },
  stance: 'archer', motion: 'draw', weapon: 'w_bow_0', wScale: 1.1,
  hero: { fh: [0.95, 0.16], wa: 0.08, bh: [0.1, 0.14], draw: 0.8, ff: [0.32, 0], bf: [-0.36, 0], lean: -0.04 },
  legs: { col: '#5a4a2a', boot: '#6a4a2a', bootH: 0.55, cuff: '#e2d6a8' },
  arms: { kind: 'short', col: '#6a7d3a' },
  armF: { kind: 'short', col: '#6a7d3a', gaunt: '#8a5a32', gauntFrom: 0.55 },
  back(g, c) {
    quiver(g, -c.S * 0.6, -c.T * 0.6, -0.45, '#7a5030', 4, '#ffffff');
    cape(g, c, { len: c.T * 0.5, w: c.S * 1.25, col: '#4a5a2a', flow: 5, dy: 0 });
  },
  hairBack(g, c) { // 高いポニーテール（羽根の髪飾り付き）
    const d = wv(c, 0.9), b = (c.sway || 0) * 0.1, hc = c.col.hair;
    ribbon(g, [-0.55, -0.9, -1.25, -0.95, -1.75 + d * 0.3, -0.4 + b, -1.9 + d * 0.7, 0.4, -2.2 + d, 1.3 + b], 0.75, 0.2, hairGrad(g, hc, -1, 1.5), 1.1 * c.u);
    g.save(); g.translate(-0.75, -1.0); g.rotate(-0.9);
    g.beginPath(); lock(g, 0, 0, 0.1, -0.5, 0.0, -1.0, 0.3); fo(g, '#f4f0e0', 0.7 * c.u);
    g.strokeStyle = rgba('#5a7a3a', 0.8); g.lineWidth = 0.05; g.beginPath(); g.moveTo(0, 0); g.lineTo(0.02, -0.9); g.stroke();
    g.restore();
    ell(g, -0.62, -0.92, 0.2, 0.16, '#c8a060', 0.8 * c.u);
  },
  torso(g, c) {
    body(g, c, c.col.out, { chest: 0.45 });
    clipBody(g, c, () => {
      pl(g, [-0.6, -c.T - 1, 0.8, -c.T + 3.4, 2.4, -c.T - 1]); fo(g, '#f0e6cc', 0.7);
      g.strokeStyle = '#7a5030'; g.lineWidth = 0.5; for (const y of [-c.T + 0.6, -c.T + 1.8]) { g.beginPath(); g.moveTo(0.1, y); g.lineTo(1.6, y + 0.6); g.moveTo(1.6, y); g.lineTo(0.1, y + 0.6); g.stroke(); }
      band(g, [c.S * 0.9, -c.T + 1.5, -c.W - 1, -c.T * 0.25], 1.6, '#7a5030', 0.8); // 矢筒の革帯
    }, { chest: 0.45 });
    belt(g, c, -c.T * 0.28, '#6a4428', 1.8, '#c8a060');
    pl(g, [c.W * 0.4, -c.T * 0.28 + 1.4, c.W * 0.4 + 2.8, -c.T * 0.28 + 1.4, c.W * 0.4 + 2.6, -c.T * 0.28 + 4.4, c.W * 0.4 + 0.2, -c.T * 0.28 + 4.4]); fo(g, '#8a6040', 0.8);
  },
  lowerFront(g, c) {
    skirt(g, c, { top: -c.T * 0.25, len: c.T * 0.25 + c.leg * 0.3, w0: c.W, flare: c.H + 1.6, col: c.col.out, folds: 2, jag: 3, jagD: 1.6 });
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.34, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.04, 0.1, 0.8, -0.3, 0.3, -0.44, -0.2, -0.3, -0.6, -0.1, -0.74, 0.36]);
    locks(g, c, c.col.hair, [[0.6, -0.85, 1.05, -0.45, 1.1, 0.12, 0.5], [0.2, -0.8, 0.5, -0.4, 0.4, -0.05, 0.36], [-0.82, -0.1, -0.95, 0.35, -0.85, 0.72, 0.32]]);
    shine(g, c);
    ell(g, 0.92, -0.42, 0.1, 0.16, '#6aa84a', 0.7 * c.u, 0.6); // 葉の髪留め
  },
  box: [104, 96, 82],
};

// ------------------------------------------------------------
// R セイラ：聖堂騎士。全身の板金鎧・三つ編み・大きな塔盾・騎槍
// ------------------------------------------------------------
const PLATE = '#d0d6e4', SEIRA_BLUE = '#2d4fa8', GOLD = '#d4a017';
const seira = {
  body: { hr: 9.2, torso: 14, leg: 15, sh: 7.6, wa: 4.8, hip: 5.4, aw: 3.4, lw: 3.8, k: 1.05 },
  face: { shape: 'oval', eyes: 'calm', mouth: 'smile', brow: 'soft' },
  stance: 'guard', motion: 'thrust', weapon: 'w_spear_2', wScale: 1.05,
  hero: { fh: [0.5, 0.4], wa: 0.02, bh: [0.48, 0.5], ff: [0.32, 0], bf: [-0.3, 0] },
  attack: [{ bh: [0.34, 0.44] }, { bh: [0.6, 0.38] }, { bh: [0.5, 0.42] }],
  pose: {},
  legs: { col: '#3a4a7a', knee: PLATE, boot: PLATE, bootH: 0.62, bootW: 1.25, shoe: 'sabaton' },
  arms: { col: '#3a4a7a', gaunt: PLATE, gauntFrom: 0.42, elbow: PLATE },
  armF: { col: '#3a4a7a', gaunt: PLATE, gauntFrom: 0.42, elbow: PLATE, hook(g, c, p) { pauldron(g, p[0] + 0.4, p[1] - 0.4, 4.6, PLATE, { trim: GOLD }); } },
  back(g, c) {
    cape(g, c, { len: c.T + c.leg * 0.78, w: c.S * 1.35, col: SEIRA_BLUE, flow: 8, dy: 0, trim: GOLD, lining: '#1a2f6a' });
  },
  hairBack(g, c) { // 三つ編み
    const d = wv(c, 0.6), L = c.toWaist;
    const pts = []; for (let i = 0; i < 9; i++) { const t = i / 8; pts.push(-0.85 - t * 0.3 + d * t, 0.1 + t * (L - 0.2)); }
    braid(g, c, c.col.hair, pts, 0.42);
    ell(g, -1.15 + d, L + 0.1, 0.22, 0.14, SEIRA_BLUE, 0.8 * c.u);
    pl(g, [-1.2 + d, L + 0.2, -1.05 + d, L + 0.75, -1.3 + d, L + 0.7]); fo(g, hairGrad(g, c.col.hair), 0.8 * c.u);
  },
  torso(g, c) {
    const o = { chest: 1.0 };
    body(g, c, PLATE, o);
    clipBody(g, c, () => {
      g.strokeStyle = rgba('#ffffff', 0.7); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-1, -c.T + 2); g.quadraticCurveTo(2.4, -c.T * 0.6, 1.5, -c.T * 0.38); g.stroke();
      pl(g, [-c.W - 1, -c.T * 0.38, c.W + 2, -c.T * 0.38, c.W + 2, -c.T * 0.3, -c.W - 1, -c.T * 0.3]); fo(g, GOLD, 0.5);
      for (let i = 0; i < 2; i++) { const y = -c.T * 0.26 + i * 2.2; pl(g, [-c.W - 1, y, c.W + 2, y - 0.2, c.W + 2, y + 1.9, -c.W - 1, y + 2]); fo(g, lin(g, PLATE, 0, y, 0, y + 2), 0.7); }
    }, o);
    // 胸の聖印
    const ex = 1.6, ey = -c.T * 0.66;
    glow(g, ex, ey, 4, '#fff6c0', 0.5);
    pl(g, [ex - 0.6, ey - 2.6, ex + 0.6, ey - 2.6, ex + 0.6, ey - 0.6, ex + 2.2, ey - 0.6, ex + 2.2, ey + 0.6, ex + 0.6, ey + 0.6, ex + 0.6, ey + 2.6, ex - 0.6, ey + 2.6, ex - 0.6, ey + 0.6, ex - 2.2, ey + 0.6, ex - 2.2, ey - 0.6, ex - 0.6, ey - 0.6]);
    fo(g, lin(g, '#ffe28a', 0, ey - 3, 0, ey + 3), 0.7);
    // 立ち襟（喉当て）
    pl(g, [-c.S * 0.5, -c.T + 0.6, -c.S * 0.45, -c.T - 2.2, c.S * 0.55, -c.T - 2.4, c.S * 0.6, -c.T + 0.6]); fo(g, lin(g, PLATE, 0, -c.T - 2.4, 0, -c.T + 0.6), 1);
    g.strokeStyle = GOLD; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-c.S * 0.45, -c.T - 2.1); g.lineTo(c.S * 0.55, -c.T - 2.3); g.stroke();
  },
  lowerFront(g, c) {
    // 草摺（板の重なり）と青い前垂れ
    for (const s of [-1, 1]) { pl(g, [s * c.W * 0.3, 0.2, s * (c.H + 1.6), 0.6, s * (c.H + 2.2), 4.4, s * c.W * 0.5, 4.2]); fo(g, lin(g, PLATE, 0, 0, 0, 4.4), 0.9); }
    const w = wv(c, 1.5);
    pl(g, [-1.6, -c.T * 0.3, 3.4, -c.T * 0.3, 3.2 + w, c.leg * 0.62, 0.8 + w, c.leg * 0.7, -1.4 + w, c.leg * 0.62]);
    fo(g, lin(g, SEIRA_BLUE, 0, 0, 0, c.leg * 0.7), 1);
    g.strokeStyle = GOLD; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0.9 + w * 0.3, -c.T * 0.2); g.lineTo(0.9 + w * 0.8, c.leg * 0.55); g.moveTo(-0.6 + w * 0.5, c.leg * 0.2); g.lineTo(2.4 + w * 0.5, c.leg * 0.2); g.stroke();
  },
  preArm(g, c) { // 塔盾（後ろの手で構える）
    const x = c.bp[4] + 1.5, y = c.bp[5] + 3, w = c.art ? 8.6 : 7.4, h = c.art ? 18 : 15;
    g.save(); g.translate(x, y); g.rotate(-0.06);
    pl(g, [-w, -h * 0.55, w, -h * 0.55, w, h * 0.25, 0, h * 0.62, -w, h * 0.25]);
    fo(g, lin(g, PLATE, -w, -h, w, h, 0.4, -0.3), 1.2);
    pl(g, [-w + 1.3, -h * 0.55 + 1.3, w - 1.3, -h * 0.55 + 1.3, w - 1.3, h * 0.2, 0, h * 0.5, -w + 1.3, h * 0.2]);
    fo(g, lin(g, SEIRA_BLUE, -w, -h, w, h, 0.25, -0.35), 0.7);
    glow(g, 0, -h * 0.1, w * 0.9, '#fff6c0', 0.35);
    g.strokeStyle = GOLD; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(0, -h * 0.45); g.lineTo(0, h * 0.4); g.moveTo(-w * 0.6, -h * 0.12); g.lineTo(w * 0.6, -h * 0.12); g.stroke();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.strokeStyle = rgba('#ffe28a', 0.7); g.lineWidth = 0.4; g.beginPath(); g.moveTo(Math.cos(a) * 1.4, -h * 0.12 + Math.sin(a) * 1.4); g.lineTo(Math.cos(a) * 3, -h * 0.12 + Math.sin(a) * 3); g.stroke(); }
    gem(g, 0, -h * 0.12, 1.2, '#7ab8ff');
    g.restore();
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.4, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.06, 0.3, 0.85, -0.2, 0.32, -0.5, 0.2, -0.52, -0.2, -0.25, -0.6, -0.05, -0.74, 0.4]);
    locks(g, c, c.col.hair, [[0.85, -0.3, 1.12, 0.3, 1.0, 0.9, 0.36], [-0.2, -0.5, -0.5, -0.1, -0.6, 0.3, 0.3]]);
    shine(g, c);
  },
  headwear(g, c) { // 額の金の環冠
    const u = c.u;
    g.strokeStyle = OUT; g.lineWidth = 0.22; g.beginPath(); g.ellipse(0.05, -0.42, 1.05, 0.28, -0.15, Math.PI * 0.95, Math.PI * 2.03); g.stroke();
    g.strokeStyle = GOLD; g.lineWidth = 0.13; g.stroke();
    gem(g, 0.72, -0.55, 0.13, '#7ab8ff', 0.6 * u);
  },
  box: [116, 102, 88],
};

// ------------------------------------------------------------
// R ダンテ：炎の傭兵。荒れた赤髪・顔の傷・長いコート・肩に担いだ大剣
// ------------------------------------------------------------
const DANTE_COAT = '#3a2a2a', DANTE_LINE = '#ff6b3d';
const dante = {
  body: { hr: 8.6, torso: 15.5, leg: 16.5, sh: 8.4, wa: 5.2, hip: 5.6, aw: 3.6, lw: 4, k: 1.08, headFwd: 0.3 },
  face: {
    shape: 'sharp', eyes: 'fierce', mouth: 'smirk', brow: 'angry',
    marks(g, c) { // 左目を縦に走る古傷
      g.strokeStyle = rgba('#a84a3a', 0.9); g.lineWidth = 1.4 * c.u; g.beginPath(); g.moveTo(-0.22, -0.15); g.lineTo(0.02, 0.68); g.stroke();
      g.strokeStyle = rgba('#a84a3a', 0.8); g.lineWidth = 0.7 * c.u; for (const t of [0.25, 0.5, 0.75]) { const x = -0.22 + 0.24 * t, y = -0.15 + 0.83 * t; g.beginPath(); g.moveTo(x - 0.08, y + 0.02); g.lineTo(x + 0.08, y - 0.02); g.stroke(); }
    },
  },
  stance: 'shoulder', motion: 'heavy', weapon: 'w_greatsword_1', wScale: 1.08, heavy: true, wBehind: true, heroBehind: true,
  hero: { fh: [0.42, 0.22], wa: -1.25, bh: [-0.32, 0.72], ff: [0.4, 0], bf: [-0.38, 0], lean: 0.02 },
  legs: { col: '#2a2020', boot: '#3a2a20', bootH: 0.5, cuff: '#5a3a2a' },
  arms: { col: DANTE_COAT, cuff: DANTE_LINE },
  armF: { kind: 'wrap', wrap: '#d8c8b0', gaunt: '#4a3a30', gauntFrom: 0.75, hook(g, c, p) { band(g, [p[0], p[1], p[0] + (p[2] - p[0]) * 0.45, p[1] + (p[3] - p[1]) * 0.45], c.I.aw * 1.45, DANTE_COAT, 1); } },
  back(g, c) { glow(g, 0, -c.T * 0.5, 22, '#ff6b3d', 0.15); },
  hairBack(g, c) {
    const d = wv(c, 0.5);
    locks(g, c, c.col.hair, [[-0.4, -0.9, -1.2, -1.0, -1.65 + d, -0.6, 0.6], [-0.8, -0.3, -1.5, -0.1, -1.8 + d, 0.3, 0.55], [-0.85, 0.2, -1.3, 0.6, -1.4 + d, 1.0, 0.45], [-0.6, 0.5, -0.9, 0.9, -0.85 + d, 1.25, 0.35]]);
  },
  lowerBack(g, c) { // コートの長い裾（後ろ）
    skirt(g, c, { top: -c.T * 0.3, len: c.T * 0.3 + c.leg * 0.85, w0: c.W + 0.4, flare: c.H + 5, col: DANTE_COAT, jag: 3, jagD: 2.5, trail: 5, folds: 2 });
  },
  torso(g, c) {
    const o = { chest: 0.9 };
    body(g, c, '#1a1414', o);
    clipBody(g, c, () => {
      // 開いたコートの前身頃（裏地は橙）
      pl(g, [-c.S * 1.2, -c.T - 2, -0.4, -c.T - 2, 0.4, -c.T * 0.4, -0.2, 1, -c.S * 1.2, 1]); fo(g, lin(g, DANTE_COAT, -c.S, -c.T, 0, 0), 1);
      pl(g, [c.S * 1.4, -c.T - 2, 3.6, -c.T - 2, 3.0, -c.T * 0.4, 3.8, 1, c.S * 1.4, 1]); fo(g, lin(g, shade(DANTE_COAT, 0.08), 0, -c.T, c.S, 0), 1);
      g.strokeStyle = DANTE_LINE; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-0.4, -c.T - 1); g.lineTo(0.4, -c.T * 0.4); g.lineTo(-0.2, 1); g.moveTo(3.6, -c.T - 1); g.lineTo(3.0, -c.T * 0.4); g.lineTo(3.8, 1); g.stroke();
      // 交差する2本の革帯
      band(g, [-c.S, -c.T + 2.5, c.W + 1.5, -c.T * 0.3], 1.4, '#5a3a24', 0.8);
      band(g, [c.S, -c.T + 2.5, -c.W - 1, -c.T * 0.3], 1.4, '#4a2e1c', 0.8);
      ell(g, 1.4, -c.T * 0.62, 1.1, 1.1, '#b8b8c0', 0.7);
    }, o);
    belt(g, c, -c.T * 0.24, '#2a1a14', 2.4, '#b8b8c0');
    // 立てた襟
    pl(g, [-c.S * 0.75, -c.T + 0.8, -c.S * 0.85, -c.T - 3.8, -0.6, -c.T - 1.8, c.S * 0.8, -c.T - 3.6, c.S * 0.7, -c.T + 0.8]);
    fo(g, lin(g, DANTE_COAT, 0, -c.T - 4, 0, -c.T + 1), 1);
    g.strokeStyle = DANTE_LINE; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-c.S * 0.85, -c.T - 3.6); g.lineTo(-0.6, -c.T - 1.6); g.lineTo(c.S * 0.8, -c.T - 3.4); g.stroke();
  },
  lowerFront(g, c) { // コートの前裾
    const w = wv(c, 2);
    pl(g, [c.W * 0.4, -c.T * 0.24, c.W + 1.2, -c.T * 0.24, c.H + 2.4 + w, c.leg * 0.72, c.H + 0.4 + w, c.leg * 0.66, c.W * 0.5 + w, c.leg * 0.74]);
    fo(g, lin(g, DANTE_COAT, 0, 0, 0, c.leg), 1);
    g.strokeStyle = DANTE_LINE; g.lineWidth = 0.6; g.beginPath(); g.moveTo(c.W + 1.2, -c.T * 0.24); g.lineTo(c.H + 2.4 + w, c.leg * 0.72); g.stroke();
  },
  hairFront(g, c) {
    const hc = c.col.hair;
    cap(g, c, hc, [-1.06, 0.3, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.06, 0.0, 0.7, -0.3, 0.1, -0.4, -0.5, -0.2, -0.75, 0.3]);
    const gr = g.createLinearGradient(0, -1.8, 0, 0.2); gr.addColorStop(0, '#ffb24a'); gr.addColorStop(0.35, shade(hc, 0.15)); gr.addColorStop(1, shade(hc, -0.35));
    locks(g, c, hc, [
      [0.3, -0.9, 1.1, -0.85, 1.45, -0.35, 0.55], [0.1, -0.8, 0.75, -0.4, 1.05, 0.15, 0.4], [-0.2, -0.75, 0.15, -0.3, 0.3, 0.05, 0.36],
      [0.2, -1.0, 0.6, -1.55, 1.15, -1.6, 0.5], [-0.2, -1.05, -0.1, -1.7, 0.4, -1.95, 0.5], [-0.6, -0.9, -0.85, -1.5, -0.55, -1.85, 0.46], [-0.85, -0.6, -1.4, -1.0, -1.45, -1.35, 0.4],
    ], gr);
    shine(g, c, -0.6, 0.6);
  },
  fx(g, c) { for (let i = 0; i < 4; i++) { const t = (c.f * 0.27 + i * 0.25) % 1, x = -8 + i * 6 + Math.sin(i * 2 + c.f) * 2, y = -6 - t * 34; g.fillStyle = rgba(i % 2 ? '#ffcc4d' : '#ff6b3d', 0.85 * (1 - t)); g.fillRect(x, y, 1.2, 1.2); } },
  box: [116, 104, 92],
};

// ------------------------------------------------------------
// R ユキ：氷の姫君。姫カット・氷のティアラ・大きく広がる釣鐘のドレス・雪の結晶の杖
// ------------------------------------------------------------
const YUKI_BLUE = '#59c8ff', YUKI_PALE = '#eaf6ff';
const yuki = {
  body: { hr: 10, torso: 11.5, leg: 13, sh: 5.2, wa: 3.8, hip: 4.6, aw: 2.5, lw: 2.9, neck: 1.0 },
  face: { shape: 'oval', eyes: 'calm', mouth: 'smile', brow: 'soft', mouthS: 0.8 },
  stance: 'regalCast', motion: 'cast', weapon: 'staff_yuki', wScale: 1.05,
  hero: { fh: [0.5, 0.12], wa: 0.12, bh: [0.3, 0.32], ff: [0.12, 0], bf: [-0.12, 0] },
  legs: { col: '#ffffff', boot: '#a8dcff', bootH: 0.25 },
  arms: { col: YUKI_PALE, bell: 2.4, bellTrim: YUKI_BLUE, puff: 1.05 },
  back(g, c) { // 透ける長い引き裾
    const w = wv(c, 4);
    g.save(); g.globalAlpha = 0.75;
    pl(g, [-c.W, -c.T * 0.3, -c.H - 6 + w, c.leg * 0.95, -c.H - 14 + w * 1.4, c.leg + 1, 2, c.leg + 1, c.W, -c.T * 0.3]);
    fo(g, lin(g, '#a8dcff', 0, -c.T * 0.3, -10, c.leg, 0.3, -0.2), 0.8);
    g.restore();
  },
  hairBack(g, c) { longHair(g, c, c.col.hair, { len: c.toHip + 0.6, w: 1.1, tips: 5, tipD: 0.2, wind: 0.5, dark: -0.25 }); },
  torso(g, c) {
    const o = { chest: 0.4 };
    body(g, c, YUKI_PALE, o);
    clipBody(g, c, () => {
      pl(g, [-0.4, -c.T, 3.2, -c.T, 2.2, -c.T * 0.3, 0.4, -c.T * 0.3]); fo(g, lin(g, YUKI_BLUE, 0, -c.T, 0, 0), 0.6);
      g.strokeStyle = '#ffffff'; g.lineWidth = 0.4; for (let y = -c.T + 2; y < -c.T * 0.35; y += 2) { g.beginPath(); g.moveTo(0.3, y); g.lineTo(2.6, y + 0.8); g.moveTo(2.6, y); g.lineTo(0.3, y + 0.8); g.stroke(); }
    }, o);
    // 白い毛皮の襟
    for (let i = 0; i < 6; i++) { const x = -c.S * 0.95 + i * c.S * 0.38, y = -c.T + 0.4 + Math.sin(i * 1.3) * 0.4; ell(g, x + 0.6, y, 1.8, 1.4, rad(g, '#ffffff', x, y, 2, 0.1, -0.15), 0.8); }
    snowflake(g, 1.4, -c.T + 3.2, 1.7, YUKI_BLUE, 0.6);
    ell(g, 1.4, -c.T + 3.2, 0.6, 0.6, '#ffffff', 0.5);
  },
  lowerFront(g, c) { // 二重の釣鐘スカート
    const top = -c.T * 0.32, len = c.T * 0.32 + c.leg * 0.9;
    skirt(g, c, { top, len, w0: c.W, flare: c.H + 7.5, col: '#a8dcff', folds: 0, curve: 2.2 });
    skirt(g, c, { top, len: len * 0.78, w0: c.W, flare: c.H + 6.2, col: YUKI_PALE, scallop: 5, scallopD: 1.6, hem: YUKI_BLUE, hemW: 0.9, folds: 4 });
    for (const [x, y] of [[-3, len * 0.5], [3.5, len * 0.42], [0.5, len * 0.66]]) snowflake(g, x, top + y, 1.3, rgba(YUKI_BLUE, 0.8), 0.4);
  },
  hairFront(g, c) { himeBangs(g, c, c.col.hair, -0.06); shine(g, c, -0.66, 0.7); },
  headwear(g, c) { // 氷のティアラ
    const u = c.u, y = -0.72;
    g.save(); g.translate(0.15, y); g.rotate(-0.16);
    const pts = [-0.75, 0.14, -0.6, -0.12, -0.45, 0.04, -0.25, -0.38, -0.05, 0.0, 0.18, -0.62, 0.4, 0.0, 0.58, -0.36, 0.74, 0.04, 0.86, -0.1, 0.92, 0.16];
    glow(g, 0.18, -0.2, 0.8, YUKI_BLUE, 0.4);
    pl(g, pts); fo(g, lin(g, '#e8f8ff', 0, -0.6, 0, 0.16, 0.2, -0.3), 0.9 * u);
    gem(g, 0.18, -0.12, 0.13, YUKI_BLUE, 0.6 * u);
    g.restore();
  },
  fx(g, c) { for (let i = 0; i < 4; i++) { const t = (c.f * 0.2 + i * 0.25) % 1, x = -14 + i * 8 + Math.sin(t * 6 + i) * 2, y = -c.T * 2 + t * 34; snowflake(g, x, y, 1.3, rgba('#cfefff', 0.9 * (1 - t)), 0.4); } },
  box: [104, 96, 82],
};

// ------------------------------------------------------------
// R フェイ：疾風の刺客。長身で脚が長い・口元の覆面・額当て・膝まである高い結い髪・長いマフラー
// ------------------------------------------------------------
const FEI_LIME = '#5fe38f', FEI_DARK = '#1f3a33';
const fei = {
  body: { hr: 8.4, torso: 13.5, leg: 18, sh: 6.2, wa: 4, hip: 4.8, aw: 2.8, lw: 3.2, k: 1.04, arm: 15 },
  face: {
    shape: 'sharp', eyes: 'sharp', mouth: 'none', brow: 'angry', noNose: true,
    marks(g, c) { // 口元の覆面
      g.save(); g.beginPath(); g.ellipse(0, 0.02, 1.0, 1.15, 0, 0, TAU); g.clip();
      g.beginPath(); g.moveTo(-1.1, 0.42); g.quadraticCurveTo(0.2, 0.5, 1.2, 0.36); g.lineTo(1.2, 1.5); g.lineTo(-1.1, 1.5); g.closePath();
      fo(g, lin(g, FEI_DARK, 0, 0.4, 0, 1.3), 1.1 * c.u);
      g.strokeStyle = rgba('#000000', 0.3); g.lineWidth = 0.6 * c.u; g.beginPath(); g.moveTo(0.1, 0.6); g.quadraticCurveTo(0.5, 0.8, 0.9, 0.62); g.stroke();
      g.restore();
    },
  },
  stance: 'lowStance', motion: 'stab', weapon: 'w_dagger_2', wScale: 1.05,
  hero: { fh: [0.75, 0.42], wa: 2.4, bh: [-0.7, 0.3], ff: [0.62, 0], bf: [-0.55, 0.05], lean: 0.22, drop: 0.14 },
  legs: { kind: 'wrap', col: FEI_DARK, wrap: '#c8d8c8', boot: '#14241f', bootH: 0.3 },
  arms: { kind: 'wrap', wrap: '#c8d8c8' },
  armF: { kind: 'wrap', wrap: '#c8d8c8', gaunt: FEI_DARK, gauntFrom: 0.62 },
  back(g, c) { // 二本の長いマフラー
    const w = wv(c, 10), y = -c.T - 0.5, wn = c.wind || 0;
    ribbon(g, [0, y, -5, y + 1, -12 + w * 0.5, y + 0.5 + c.sway, -20 + w, y + 2 - wn * 4, -27 + w * 1.3, y + 1 - wn * 6], 3, 1.6, lin(g, FEI_LIME, 0, y - 3, 0, y + 6), 1);
    ribbon(g, [0, y + 1, -4, y + 3, -10 + w * 0.4, y + 5 + c.sway, -16 + w * 0.8, y + 6 - wn * 3], 2.4, 1.2, lin(g, '#3ab870', 0, y, 0, y + 8), 1);
  },
  hairBack(g, c) { // 高い位置で結った長い髪
    const d = wv(c, 1.6), b = (c.sway || 0) * 0.12, hc = c.col.hair, L = c.toHip;
    ribbon(g, [-0.5, -1.0, -1.3, -1.1, -1.9 + d * 0.3, -0.5 + b, -2.4 + d * 0.6, 0.6, -2.7 + d, L * 0.6 + b, -3.0 + d * 1.2, L], 0.85, 0.15, hairGrad(g, hc, -1, L), 1.1 * c.u);
    ell(g, -0.62, -0.98, 0.24, 0.2, '#d8b040', 0.8 * c.u);
  },
  torso(g, c) {
    const o = { chest: 0.4 };
    body(g, c, FEI_DARK, o);
    clipBody(g, c, () => {
      pl(g, [-c.S, -c.T - 1, 2.8, -c.T * 0.35, -c.S, -c.T * 0.35]); fo(g, lin(g, '#2a4a40', 0, -c.T, 0, 0), 0.8);
      g.strokeStyle = FEI_LIME; g.lineWidth = 0.8; g.beginPath(); g.moveTo(c.S * 0.8, -c.T - 0.5); g.lineTo(-0.5, -c.T * 0.4); g.stroke();
    }, o);
    // 帯（腰ひもの結び目）
    belt(g, c, -c.T * 0.36, FEI_LIME, 2.4, null, 1.02);
    const w = wv(c, 3);
    ribbon(g, [-c.W, -c.T * 0.3, -c.W - 3 + w * 0.5, -c.T * 0.1, -c.W - 5 + w, 3], 1.6, 1, FEI_LIME, 0.8);
    // 腰の苦無
    g.save(); g.translate(c.W + 0.5, -c.T * 0.2); g.rotate(0.5); pl(g, [-0.6, 0, 0.6, 0, 0, 4.2]); fo(g, '#c8ccd8', 0.6); band(g, [0, 0, 0, -2.4], 0.8, '#3a2a20', 0.5); g.restore();
  },
  lowerFront(g, c) { // 前後に分かれた垂れ布
    const w = wv(c, 3);
    pl(g, [c.W * 0.1, -c.T * 0.26, c.W + 0.6, -c.T * 0.26, c.H + 1.6 + w, c.leg * 0.5, c.W * 0.3 + w, c.leg * 0.56]);
    fo(g, lin(g, FEI_DARK, 0, 0, 0, c.leg * 0.5), 1);
    g.strokeStyle = FEI_LIME; g.lineWidth = 0.5; g.beginPath(); g.moveTo(c.H + 1.6 + w, c.leg * 0.5); g.lineTo(c.W * 0.3 + w, c.leg * 0.56); g.stroke();
  },
  lowerBack(g, c) {
    const w = wv(c, 5);
    pl(g, [-c.W * 0.1, -c.T * 0.26, -c.W - 0.6, -c.T * 0.26, -c.H - 3 + w, c.leg * 0.62, -c.W * 0.4 + w, c.leg * 0.66]);
    fo(g, lin(g, '#16302a', 0, 0, 0, c.leg * 0.6), 1);
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.2, -1.1, -0.35, -0.78, -0.93, -0.05, -1.14, 0.72, -0.98, 1.06, -0.46, 1.0, -0.12, 0.5, -0.42, -0.1, -0.5, -0.6, -0.3, -0.76, 0.2]);
    locks(g, c, c.col.hair, [[0.7, -0.55, 1.1, -0.15, 1.12, 0.5, 0.34], [0.35, -0.5, 0.62, -0.1, 0.52, 0.12, 0.28], [-0.85, -0.3, -1.0, 0.2, -0.9, 0.75, 0.3]]);
  },
  headwear(g, c) { // 額当てと長い鉢巻
    const u = c.u, w = wv(c, 0.9);
    ribbon(g, [-0.95, -0.42, -1.5, -0.35, -2.0 + w, -0.1 + c.sway * 0.05, -2.5 + w * 1.4, 0.15], 0.24, 0.16, FEI_LIME, 0.7 * u);
    ribbon(g, [-0.95, -0.38, -1.4, -0.15, -1.8 + w, 0.2, -2.2 + w * 1.3, 0.55], 0.22, 0.14, '#3ab870', 0.7 * u);
    g.strokeStyle = OUT; g.lineWidth = 0.28; g.beginPath(); g.ellipse(0.05, -0.45, 1.02, 0.25, -0.12, Math.PI * 0.95, Math.PI * 2.05); g.stroke();
    g.strokeStyle = FEI_DARK; g.lineWidth = 0.18; g.stroke();
    pl(g, [0.18, -0.72, 0.92, -0.78, 0.98, -0.42, 0.2, -0.38]); fo(g, lin(g, '#c8ccd8', 0.2, -0.8, 1, -0.4, 0.4, -0.3), 0.9 * u);
    g.strokeStyle = rgba('#1a2a24', 0.8); g.lineWidth = 0.6 * u; g.beginPath(); g.moveTo(0.42, -0.66); g.lineTo(0.62, -0.5); g.lineTo(0.78, -0.68); g.stroke();
  },
  box: [116, 104, 92],
};

// ------------------------------------------------------------
// R ボルグ：雷槌の闘士。巨体・小さな頭・モヒカン・側頭の角・裸の上半身に雷の刺青
// ------------------------------------------------------------
const BOLG_Y = '#ffe14d';
const bolg = {
  body: { hr: 7.8, torso: 17, leg: 12, sh: 12.5, wa: 9, hip: 8.4, aw: 6.6, lw: 6, k: 1.16, neck: 0.4, neckW: 2, headFwd: 0.8, arm: 15 },
  face: {
    shape: 'square', eyes: 'fierce', eyeCol: '#ffe14d', ey: 0.3, mouth: 'grin', brow: 'angry', mouthS: 1.2,
    marks(g, c) { g.strokeStyle = rgba(BOLG_Y, 0.9); g.lineWidth = 1.3 * c.u; g.lineJoin = 'miter'; for (const x of [-0.25, 0.86]) { g.beginPath(); g.moveTo(x, 0.42); g.lineTo(x + 0.1, 0.56); g.lineTo(x - 0.02, 0.6); g.lineTo(x + 0.08, 0.76); g.stroke(); } g.lineJoin = 'round'; },
  },
  stance: 'brute', motion: 'heavy', weapon: 'hammer_bolg', wScale: 1.1, heavy: true,
  hero: { fh: [0.55, -0.55], wa: -0.5, bh: [0.3, 0.2], ff: [0.42, 0], bf: [-0.42, 0], lean: 0.06, drop: 0.08 },
  legs: { col: '#3a3f5a', thick: 1.15, boot: '#2a2a3a', bootH: 0.45, bootW: 1.25, cuff: '#c8b090', shoeS: 1.3 },
  arms: { kind: 'bare', gaunt: '#3a3f5a', gauntFrom: 0.72 },
  armF: {
    kind: 'bare', gaunt: '#3a3f5a', gauntFrom: 0.72,
    hook(g, c, p) {
      g.strokeStyle = rgba(BOLG_Y, 0.85); g.lineWidth = 0.8; g.lineJoin = 'miter';
      const x = p[0] + (p[2] - p[0]) * 0.3, y = p[1] + (p[3] - p[1]) * 0.3;
      g.beginPath(); g.moveTo(x - 1.4, y - 1); g.lineTo(x + 0.4, y + 0.4); g.lineTo(x - 0.6, y + 0.8); g.lineTo(x + 1.4, y + 2.4); g.stroke(); g.lineJoin = 'round';
      pauldron(g, p[0] + 0.6, p[1] - 0.8, 5.4, '#4a4f6a', { spikes: 3, spikeCol: '#e8e8f0', trim: BOLG_Y });
    },
  },
  back(g, c) { // 背中の雷の輪（小太鼓）
    const cx = -c.S * 0.2, cy = -c.T * 0.85;
    g.strokeStyle = OUT; g.lineWidth = 2.6; g.beginPath(); g.arc(cx, cy, 13, Math.PI * 0.85, Math.PI * 1.95); g.stroke();
    g.strokeStyle = '#8a7a4a'; g.lineWidth = 1.4; g.stroke();
    for (let i = 0; i < 4; i++) { const a = Math.PI * (0.95 + i * 0.3); ell(g, cx + Math.cos(a) * 13, cy + Math.sin(a) * 13, 2.4, 2.4, rad(g, '#c8a040', cx + Math.cos(a) * 13, cy + Math.sin(a) * 13, 2.6), 0.9); star(g, cx + Math.cos(a) * 13, cy + Math.sin(a) * 13, 1.2, BOLG_Y, 3, 0.4, c.f * 0.4); }
  },
  torso(g, c) {
    const o = { chest: 2.2, ww: 1.02 };
    body(g, c, c.col.skin, o);
    clipBody(g, c, () => {
      // 胸と腹の筋肉
      g.strokeStyle = rgba('#6a3a1a', 0.45); g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(-c.S * 0.5, -c.T + 7); g.quadraticCurveTo(1, -c.T + 10, 4, -c.T + 7); g.stroke();
      g.beginPath(); g.moveTo(1.4, -c.T + 7.5); g.lineTo(1.4, -c.T * 0.3); g.stroke();
      for (let i = 0; i < 2; i++) { const y = -c.T * 0.48 + i * 2.6; g.beginPath(); g.moveTo(-1.4, y); g.lineTo(4, y - 0.2); g.stroke(); }
      // 雷の刺青
      g.strokeStyle = rgba('#2a6aff', 0.9); g.lineWidth = 1.1; g.lineJoin = 'miter';
      g.beginPath(); g.moveTo(-c.S * 0.8, -c.T + 3); g.lineTo(-2, -c.T + 6); g.lineTo(-3.2, -c.T + 7); g.lineTo(-0.5, -c.T + 11); g.stroke();
      g.strokeStyle = rgba(BOLG_Y, 0.95); g.lineWidth = 0.6; g.stroke(); g.lineJoin = 'round';
      // 斜めの鎖
      for (let i = 0; i < 7; i++) { const t = i / 6, x = c.S * 0.9 + (-c.W - 1 - c.S * 0.9) * t, y = -c.T + 2 + (c.T * 0.75) * t; ell(g, x, y, 1.1, 0.7, '#9aa0b0', 0.6, -0.6); }
    }, o);
    belt(g, c, -c.T * 0.22, '#2a2a3a', 3.6, null, 1.04);
    g.save(); g.translate(1.8, -c.T * 0.22 + 1.6); pl(g, [-2.6, -2.4, 2.6, -2.4, 2.6, 2.4, -2.6, 2.4]); fo(g, lin(g, '#c8a040', 0, -2.4, 0, 2.4), 0.8);
    g.lineJoin = 'miter'; pl(g, [0.6, -2, -1.2, 0.3, 0.2, 0.3, -0.8, 2, 1.4, -0.6, 0, -0.6]); fo(g, BOLG_Y, 0.5); g.lineJoin = 'round'; g.restore();
  },
  lowerFront(g, c) { // 毛皮の腰巻
    skirt(g, c, { top: -c.T * 0.12, len: c.T * 0.12 + c.leg * 0.4, w0: c.W * 1.04, flare: c.H + 2.4, col: '#a88a60', jag: 6, jagD: 2.2, folds: 2 });
  },
  hairBack(g, c) { // モヒカンの後ろ側
    locks(g, c, c.col.hair, [[-0.3, -0.95, -0.9, -1.4, -1.35, -1.2, 0.5], [-0.6, -0.7, -1.2, -0.85, -1.5, -0.5, 0.45]]);
  },
  hairFront(g, c) {
    // 刈り上げた側頭部
    g.save(); g.beginPath(); g.ellipse(0, 0, 1.02, 1.02, 0, Math.PI, TAU); g.clip();
    g.fillStyle = rgba('#5a4a3a', 0.35); g.fillRect(-1.1, -1.1, 2.2, 0.85); g.restore();
    // 角（こめかみから前へ反る）
    const u = c.u;
    for (const [x, s, col] of [[-0.55, -1, '#c8b8a0'], [0.85, 1, '#e8dcc8']]) {
      smooth(g, [x - 0.2, -0.45, x + s * 0.1, -1.0, x + s * 0.55, -1.5, x + s * 0.4, -1.05, x + 0.2, -0.4]);
      fo(g, lin(g, col, x, -1.5, x, -0.4, 0.3, -0.4), 1 * u);
    }
    // 雷形のモヒカン
    const gr = g.createLinearGradient(0, -2.2, 0, -0.6); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, BOLG_Y); gr.addColorStop(1, '#c89a10');
    g.lineJoin = 'miter';
    pl(g, [0.8, -0.75, 1.15, -1.3, 0.6, -1.15, 0.6, -1.95, 0.05, -1.4, -0.1, -2.1, -0.5, -1.45, -0.85, -1.85, -0.95, -1.1, -1.25, -1.05, -0.8, -0.72, 0.2, -0.95]);
    fo(g, gr, 1.1 * u); g.lineJoin = 'round';
  },
  fx(g, c) {
    for (let i = 0; i < 2; i++) {
      const t = (c.f * 0.5 + i * 0.5) % 1, x = (i ? 1 : -1) * (c.I.S + 4), y = -c.I.leg - c.I.T * (0.3 + t * 0.6);
      bolt(g, [x, y, x + 2, y + 3, x - 1, y + 5, x + 1.5, y + 8], BOLG_Y, 0.6);
    }
  },
  box: [136, 108, 94],
};

export const DESIGNS_A = { n_mina: mina, n_kuro: kuro, n_tetra: tetra, r_seira: seira, r_dante: dante, r_yuki: yuki, r_fei: fei, r_bolg: bolg };
void rad; void sparkle; void lock;
