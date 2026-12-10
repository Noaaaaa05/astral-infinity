// =============================================================
// キャラクター個別デザイン（UR・LR・MR・GR）
//   UR：クロノア・ライゼル・ノワール（宙に浮く・背後に大きな象徴物）
//   LR：セラフィナ（六枚の翼と二重の光輪という別の骨格）
//   MR：ゼノヴァ（星界の体・星座の翼・複数の武器が周回）
//   GR：アルカディア（巨大な光輪・神域・宇宙規模の髪と衣）
// =============================================================
import {
  OUT, TAU, shade, rgba, lin, rad, fo, smooth, pl, lock, band, ell, glow, sparkle, star, gem,
  skirt, cape, featherWing, halo,
  body, clipBody, belt, ribbon, hairGrad, cap, locks, shine, wv, longHair,
  bolt, crown, gear, starfield, constellation,
} from './charKit.js';
import { weaponDrawer } from './weaponArt.js';

// ------------------------------------------------------------
// UR クロノア：時空の魔女。時計を抱いた巨大な三角帽子・縦ロール・宙に浮く歯車
// ------------------------------------------------------------
const CH_G = '#ffcf3f', CH_P = '#1a1030';
function drill(g, c, x, y, L, w, col) { // 縦ロール
  const n = 5;
  for (let i = n - 1; i >= 0; i--) {
    const t = i / n, yy = y + t * L, ww = w * (1 - t * 0.6);
    ell(g, x, yy + ww * 0.5, ww, ww * 0.75, hairGrad(g, col, yy - ww, yy + ww * 1.5), 0.8 * c.u, 0.3);
    g.strokeStyle = rgba('#000000', 0.25); g.lineWidth = 0.05; g.beginPath(); g.arc(x, yy + ww * 0.5, ww * 0.7, 0.3, 2.6); g.stroke();
  }
}
const chronoa = {
  body: { hr: 9, torso: 13, leg: 15, sh: 5.8, wa: 3.8, hip: 4.6, aw: 2.6, lw: 3, hover: 8, k: 1.1 },
  face: { shape: 'sharp', eyes: 'cat', mouth: 'smirk', brow: 'soft', marks(g, c) { ell(g, 0.75, 0.62, 0.05, 0.05, '#2a1a3a'); } },
  stance: 'conductor', motion: 'circle', weapon: 'circle_chronoa', wScale: 1.05,
  hero: { fh: [0.8, -0.2], bh: [-0.4, 0.4], ff: [0.06, 0], bf: [-0.1, 0.04], tilt: 0.06 },
  legs: { kind: 'stripe', col: '#1a1030', stripe: CH_G, boot: '#2a1a4a', bootH: 0.35 },
  arms: { col: CH_P, bell: 2.6, bellTrim: CH_G },
  back(g, c) {
    glow(g, 0, -c.T * 0.7, 36, '#b06bff', 0.25);
    // 宙に浮く歯車とローマ数字の弧
    const r = c.f * 0.25;
    gear(g, -c.S - 12, -c.T - 6, 7, 10, '#c8a040', r, 0.8);
    gear(g, -c.S - 4, -c.T - 14, 4.4, 8, '#8a6a2a', -r * 1.6, 0.7);
    gear(g, c.S + 10, -c.T * 0.3, 5, 9, '#c8a040', -r * 1.2, 0.7);
    const R = c.T + 14, cy = -c.T * 0.6;
    g.strokeStyle = rgba(CH_G, 0.4); g.lineWidth = 0.6; g.beginPath(); g.arc(0, cy, R, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    g.fillStyle = rgba(CH_G, 0.8); g.font = 'bold 4px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const NUM = ['IX', 'X', 'XI', 'XII', 'I', 'II', 'III'];
    NUM.forEach((n, i) => { const a = Math.PI * (1.08 + i * 0.14); g.fillText(n, Math.cos(a) * (R + 3), cy + Math.sin(a) * (R + 3)); });
    // 長いマント
    cape(g, c, { len: c.T + c.leg * 0.9, w: c.S * 1.5, col: '#2a1a4a', flow: 9, dy: 0, lining: '#4a2a7a', trim: CH_G });
  },
  hairBack(g, c) {
    longHair(g, c, c.col.hair, { len: c.toWaist + 0.6, w: 1.1, tips: 3, wind: 0.5 });
    drill(g, c, -1.1 + wv(c, 0.3), 0.3, 2.6, 0.42, c.col.hair);
  },
  torso(g, c) {
    const o = { chest: 0.5 };
    body(g, c, CH_P, o);
    clipBody(g, c, () => {
      pl(g, [-0.2, -c.T, 3.2, -c.T, 2.4, -c.T * 0.32, 0.4, -c.T * 0.32]); fo(g, '#2a1a4a', 0.6);
      g.strokeStyle = CH_G; g.lineWidth = 0.5; for (let y = -c.T + 2; y < -c.T * 0.4; y += 2.2) { g.beginPath(); g.moveTo(0.4, y); g.lineTo(2.6, y); g.stroke(); }
    }, o);
    belt(g, c, -c.T * 0.34, '#0a0618', 1.6, CH_G);
    // 懐中時計の首飾り
    g.strokeStyle = CH_G; g.lineWidth = 0.4; g.beginPath(); g.moveTo(-1, -c.T + 0.4); g.quadraticCurveTo(1.4, -c.T + 4.6, 3.4, -c.T + 0.6); g.stroke();
    ell(g, 1.4, -c.T + 4.8, 1.6, 1.6, rad(g, '#fff6dc', 1.4, -c.T + 4.8, 1.8), 0.7);
    g.strokeStyle = '#2a1a3a'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(1.4, -c.T + 4.8); g.lineTo(1.4, -c.T + 3.7); g.moveTo(1.4, -c.T + 4.8); g.lineTo(2.2, -c.T + 5.1); g.stroke();
    // 大きな立ち襟
    pl(g, [-c.S * 0.8, -c.T + 0.8, -c.S * 1.3, -c.T - 5.4, -0.4, -c.T - 2.2, c.S * 1.0, -c.T - 5.2, c.S * 0.7, -c.T + 0.8]);
    fo(g, lin(g, '#4a2a7a', 0, -c.T - 5.4, 0, -c.T + 1), 1);
    g.strokeStyle = CH_G; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-c.S * 1.3, -c.T - 5.2); g.lineTo(-0.4, -c.T - 2); g.lineTo(c.S * 1.0, -c.T - 5); g.stroke();
  },
  lowerFront(g, c) {
    const top = -c.T * 0.34, len = c.T * 0.34 + c.leg * 0.62;
    skirt(g, c, { top, len, w0: c.W, flare: c.H + 5, col: CH_P, scallop: 5, scallopD: 1.4, hem: CH_G, hemW: 0.9, folds: 4 });
    for (let i = 0; i < 3; i++) { const x = -3 + i * 3.4, y = top + len * (0.45 + (i % 2) * 0.2); g.strokeStyle = rgba(CH_G, 0.7); g.lineWidth = 0.35; g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.moveTo(x, y); g.lineTo(x, y - 1); g.moveTo(x, y); g.lineTo(x + 0.8, y); g.stroke(); }
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.4, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.06, 0.2, 0.75, -0.25, 0.3, -0.36, -0.1, -0.2, -0.45, -0.06, -0.74, 0.4]);
    drill(g, c, 1.05, -0.1, 1.9, 0.32, c.col.hair);
    shine(g, c, -0.6, 0.65);
  },
  headwear(g, c) { // 時計の付いた巨大な三角帽子
    const u = c.u, s = (c.sway || 0) * 0.04;
    ell(g, 0.0, -0.7, 2.1, 0.42, lin(g, '#2a1a4a', -2, -1.1, 2, -0.3), 1.2 * u, -0.1);
    g.strokeStyle = CH_G; g.lineWidth = 0.08; g.beginPath(); g.ellipse(0, -0.7, 2.0, 0.36, -0.1, 0.1, Math.PI - 0.1); g.stroke();
    g.beginPath(); g.moveTo(-0.95, -0.8); g.lineTo(-0.35 + s, -3.0); g.quadraticCurveTo(-0.55 + s, -3.35, -1.2 + s, -3.4); g.quadraticCurveTo(-0.2 + s, -3.5, 0.2 + s, -3.05); g.lineTo(1.0, -0.86); g.closePath();
    fo(g, lin(g, '#2a1a4a', -1, -3.4, 1, -0.8, 0.3, -0.4), 1.2 * u);
    g.save(); g.clip(); g.fillStyle = CH_G; g.fillRect(-1.5, -1.22, 3, 0.18); g.fillRect(-1.5, -2.25, 3, 0.08); g.restore();
    // 帽子の時計
    const x = 0.05, y = -1.72, r = 0.42;
    glow(g, x, y, 0.8, CH_G, 0.5);
    ell(g, x, y, r, r, rad(g, '#fff6dc', x, y, r * 1.2), 0.9 * u);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.strokeStyle = '#2a1a3a'; g.lineWidth = 0.04; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95); g.stroke(); }
    const t = c.f * 0.5;
    g.lineWidth = 0.06; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t - 1.6) * r * 0.75, y + Math.sin(t - 1.6) * r * 0.75); g.moveTo(x, y); g.lineTo(x + Math.cos(0.4) * r * 0.5, y + Math.sin(0.4) * r * 0.5); g.stroke();
    g.strokeStyle = CH_G; g.lineWidth = 0.1; g.beginPath(); g.arc(x, y, r + 0.06, 0, TAU); g.stroke();
    // 先端の砂時計の飾り
    g.save(); g.translate(-1.25 + s, -3.25);
    pl(g, [-0.16, -0.3, 0.16, -0.3, 0.03, 0, 0.16, 0.3, -0.16, 0.3, -0.03, 0]); fo(g, '#ffffff', 0.6 * u);
    pl(g, [-0.08, 0.22, 0.08, 0.22, 0, 0.06]); fo(g, CH_G, 0);
    g.restore();
  },
  box: [140, 136, 118],
};

// ------------------------------------------------------------
// UR ライゼル：雷帝。雲に乗り、背に雷太鼓の大輪・稲妻の冠・逆立つ長い髪
// ------------------------------------------------------------
const RZ_Y = '#ffe14d', RZ_P = '#4a3a8a';
function tomoe(g, x, y, r, col, rot) {
  g.save(); g.translate(x, y); g.rotate(rot);
  for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); g.beginPath(); g.arc(0, -r * 0.45, r * 0.32, 0, TAU); g.fillStyle = col; g.fill(); g.beginPath(); g.moveTo(r * 0.32, -r * 0.45); g.quadraticCurveTo(r * 0.5, 0, 0, r * 0.15); g.lineTo(0, -r * 0.1); g.closePath(); g.fill(); }
  g.restore();
}
function cloud(g, x, y, w, col = '#e8e8ff') {
  const puffs = [[-0.8, 0.1, 0.34], [-0.45, -0.18, 0.42], [0, -0.28, 0.5], [0.45, -0.15, 0.42], [0.82, 0.08, 0.32], [0, 0.12, 0.55]];
  for (const [px, py, r] of puffs) ell(g, x + px * w, y + py * w, r * w, r * w * 0.7, rad(g, col, x + px * w, y + py * w - r * w * 0.3, r * w, 0.2, -0.25), 0.9);
  g.strokeStyle = rgba('#9aa0d0', 0.6); g.lineWidth = 0.5; g.beginPath(); g.moveTo(x - w * 0.7, y + w * 0.12); g.quadraticCurveTo(x, y + w * 0.3, x + w * 0.7, y + w * 0.1); g.stroke();
}
const raizel = {
  body: { hr: 8.4, torso: 15, leg: 15, sh: 8, wa: 5, hip: 5.4, aw: 3.6, lw: 3.8, hover: 10, k: 1.14 },
  face: { shape: 'sharp', eyes: 'fierce', mouth: 'smirk', brow: 'angry', marks(g, c) { g.strokeStyle = rgba(RZ_Y, 0.9); g.lineWidth = 0.9 * c.u; g.beginPath(); g.moveTo(-0.3, 0.45); g.lineTo(-0.2, 0.62); g.lineTo(-0.3, 0.68); g.lineTo(-0.18, 0.86); g.stroke(); } },
  stance: 'regal', motion: 'thrust', weapon: 'w_spear_4', wScale: 1.1,
  hero: { fh: [0.4, -0.75], wa: 0.15, bh: [-0.55, 0.2], ff: [0.06, 0], bf: [-0.1, 0.04], lean: -0.03 },
  legs: { col: '#2a2a4a', boot: '#1a1a30', bootH: 0.4, cuff: RZ_Y },
  arms: { col: RZ_P, gaunt: '#2a2a4a', gauntFrom: 0.6, cuff: RZ_Y },
  back(g, c) { // 八つの雷太鼓の大輪
    const cx = -1, cy = -c.T * 0.75, R = c.T + 9, rot = c.f * 0.1;
    glow(g, cx, cy, R * 1.25, RZ_Y, 0.2);
    g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.strokeStyle = OUT; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = '#c8a040'; g.lineWidth = 2; g.stroke(); g.strokeStyle = '#fff2a0'; g.lineWidth = 0.5; g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = rot + i * TAU / 8, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
      ell(g, x, y, 4.2, 4.2, rad(g, '#8a2a1a', x, y, 4.6), 1);
      ell(g, x, y, 3.2, 3.2, rad(g, '#f4e8c8', x, y, 3.4, 0.2, -0.2), 0.6);
      tomoe(g, x, y, 2.6, '#c81a1a', a);
      for (let k = 0; k < 6; k++) { const b = k * TAU / 6; ell(g, x + Math.cos(b) * 3.7, y + Math.sin(b) * 3.7, 0.3, 0.3, RZ_Y); }
    }
    if (c.f % 2 === 0) bolt(g, [cx + R, cy - 6, cx + R + 4, cy - 2, cx + R + 1, cy + 1, cx + R + 6, cy + 6], RZ_Y, 0.7);
    cape(g, c, { len: c.T + c.leg * 0.7, w: c.S * 1.4, col: RZ_P, flow: 10, dy: -0.5, lining: '#2a1a5a', trim: RZ_Y });
  },
  hairBack(g, c) { // 静電気で逆立つ長い髪
    const w = wv(c, 0.8), hc = c.col.hair;
    locks(g, c, hc, [[-0.5, -0.9, -1.4, -1.4, -2.1 + w, -1.5, 0.7], [-0.8, -0.4, -1.8, -0.6, -2.5 + w, -0.4, 0.7], [-0.9, 0.2, -1.9, 0.3, -2.4 + w, 0.8, 0.6], [-0.7, 0.6, -1.4, 1.1, -1.7 + w, 1.7, 0.5]]);
  },
  torso(g, c) {
    const o = { chest: 0.9 };
    body(g, c, '#2a2a4a', o);
    clipBody(g, c, () => {
      pl(g, [-c.S, -c.T - 1, 2.6, -c.T * 0.35, -c.S, -c.T * 0.35]); fo(g, lin(g, '#3a3a6a', 0, -c.T, 0, 0), 0.7);
      pl(g, [c.S + 1, -c.T - 1, 0.6, -c.T * 0.35, c.S + 1, -c.T * 0.35]); fo(g, lin(g, '#33335a', 0, -c.T, 0, 0), 0.7);
      g.strokeStyle = RZ_Y; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-c.S, -c.T - 0.5); g.lineTo(2.6, -c.T * 0.36); g.moveTo(c.S + 1, -c.T - 0.5); g.lineTo(0.6, -c.T * 0.36); g.stroke();
    }, o);
    // 肩の大きな雲形の肩当て
    for (const s of [-1, 1]) { const x = s * c.S * 0.9 + 0.6, y = -c.T + 0.5; for (let k = 0; k < 3; k++) ell(g, x + s * k * 1.2 - s * 1.2, y - k * 0.4, 2.6 - k * 0.4, 2, rad(g, '#c8a040', x, y - 1, 3), 0.8); }
    belt(g, c, -c.T * 0.32, '#1a1a30', 2.6, RZ_Y, 1.04);
    tomoe(g, 2.4, -c.T * 0.32 + 1.0, 1.4, '#c81a1a', 0);
  },
  lowerFront(g, c) { // 雷紋の袴
    const top = -c.T * 0.3, len = c.T * 0.3 + c.leg * 0.65;
    skirt(g, c, { top, len, w0: c.W, flare: c.H + 3.6, col: '#2a2a4a', folds: 3, hem: RZ_Y, hemW: 0.6 });
    g.strokeStyle = rgba(RZ_Y, 0.8); g.lineWidth = 0.5; g.lineJoin = 'miter';
    for (const x of [-2.6, 1.4]) { g.beginPath(); g.moveTo(x, top + len * 0.3); g.lineTo(x + 1.2, top + len * 0.45); g.lineTo(x - 0.2, top + len * 0.5); g.lineTo(x + 1.0, top + len * 0.72); g.stroke(); }
    g.lineJoin = 'round';
  },
  hairFront(g, c) {
    const hc = c.col.hair;
    cap(g, c, hc, [-1.06, 0.3, -1.12, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.04, 0.05, 0.62, -0.3, 0.1, -0.38, -0.45, -0.2, -0.75, 0.3]);
    locks(g, c, hc, [[0.4, -0.8, 1.1, -0.9, 1.55, -0.6, 0.5], [0.3, -0.6, 0.8, -0.3, 1.05, 0.12, 0.36], [-0.1, -0.6, 0.15, -0.25, 0.2, 0.06, 0.28], [0.95, -0.3, 1.15, 0.2, 1.0, 0.75, 0.3]]);
    shine(g, c, -0.6, 0.6);
  },
  headwear(g, c) { // 稲妻の冠
    const u = c.u;
    glow(g, 0.1, -1.4, 1.1, RZ_Y, 0.4);
    g.lineJoin = 'miter';
    pl(g, [-0.75, -0.8, -0.85, -1.6, -0.5, -1.15, -0.35, -2.05, -0.05, -1.25, 0.2, -2.3, 0.42, -1.25, 0.7, -1.95, 0.85, -1.05, 1.1, -1.5, 1.0, -0.78, 0.1, -0.95]);
    fo(g, lin(g, RZ_Y, 0, -2.3, 0, -0.8, 0.5, -0.3), 1 * u);
    g.lineJoin = 'round';
    gem(g, 0.2, -1.05, 0.16, '#7ab8ff', 0.6 * u);
  },
  fx(g, c) { // 足元の雲と散る稲妻
    const I = c.I, fy = c.hipY + (I.thigh + I.shin) * 0.93 + 1.5;
    cloud(g, 0, fy, 10 + (c.art ? 4 : 0));
    if (c.f % 2 === 1) bolt(g, [-12, fy + 2, -9, fy + 6, -12, fy + 8, -8, fy + 13], RZ_Y, 0.6);
  },
  box: [150, 140, 122],
};

// ------------------------------------------------------------
// UR ノワール：冥界の死霊王。骨の冠・顔の半分を覆う骨の仮面・骸骨の手・浮遊する裂けた法衣・鬼火の髑髏
// ------------------------------------------------------------
const NO_G = '#7cff9a', NO_BONE = '#e8e2d0';
function skull(g, x, y, r, col = NO_BONE, eyeCol = NO_G, lw = 0.8) {
  smooth(g, [x - r, y, x - r * 0.95, y - r * 0.8, x, y - r * 1.1, x + r * 0.95, y - r * 0.8, x + r, y, x + r * 0.6, y + r * 0.5, x + r * 0.5, y + r * 0.95, x - r * 0.5, y + r * 0.95, x - r * 0.6, y + r * 0.5]);
  fo(g, rad(g, col, x, y - r * 0.2, r * 1.2, 0.3, -0.3), lw);
  for (const s of [-1, 1]) { ell(g, x + s * r * 0.4, y - r * 0.05, r * 0.28, r * 0.32, '#0a0810'); glow(g, x + s * r * 0.4, y - r * 0.05, r * 0.5, eyeCol, 0.7); }
  pl(g, [x - r * 0.1, y + r * 0.35, x + r * 0.1, y + r * 0.35, x, y + r * 0.2]); fo(g, '#0a0810', 0);
}
const noir = {
  body: { hr: 8.2, torso: 16, leg: 16, sh: 7, wa: 4, hip: 4.8, aw: 2.6, lw: 3, hover: 9, k: 1.14, neck: 1.0 },
  noLegs: true,
  face: {
    shape: 'long', eyes: 'glow', mouth: 'none', noEar: true, noNose: true,
    marks(g, c) {
      const u = c.u;
      g.strokeStyle = rgba('#3a3048', 0.6); g.lineWidth = 1.3 * u; for (const x of [-0.08, 0.58]) { g.beginPath(); g.arc(x, 0.26, 0.24, 0.2, 2.9); g.stroke(); }
      // 顎を覆う骨の仮面（歯の並ぶ下顎）
      g.save(); g.beginPath(); g.ellipse(0, 0.05, 1.0, 1.25, 0, 0, TAU); g.clip();
      pl(g, [-1.1, 0.55, 1.2, 0.5, 1.2, 1.6, -1.1, 1.6]); fo(g, lin(g, NO_BONE, 0, 0.5, 0, 1.4, 0.2, -0.35), 1 * u);
      g.fillStyle = '#0a0810'; for (let i = 0; i < 6; i++) { const x = -0.2 + i * 0.2; g.fillRect(x, 0.66, 0.05, 0.22); }
      g.strokeStyle = OUT; g.lineWidth = 0.7 * u; g.beginPath(); g.moveTo(-0.3, 0.77); g.lineTo(1.0, 0.75); g.stroke();
      g.restore();
    },
  },
  stance: 'lich', motion: 'sweep', weapon: 'w_scythe_4', wScale: 1.15,
  hero: { fh: [0.5, 0.45], wa: -0.3, bh: [0.45, -0.45], tilt: 0.05 },
  arms: { col: '#120e1a', bell: 3.0, bellTrim: NO_G, hand: 'bone', handCol: NO_BONE },
  back(g, c) {
    glow(g, 0, -c.T * 0.5, 34, NO_G, 0.25);
    cape(g, c, { len: c.T + c.leg * 1.0, w: c.S * 1.6, col: '#0a0810', tatter: 9, flow: 8, dy: -1, lining: '#14261a' });
    // 周回する鬼火の髑髏
    for (let i = 0; i < 3; i++) {
      const a = c.f * 0.5 + i * TAU / 3, x = Math.cos(a) * (c.S + 14), y = -c.T * 0.7 + Math.sin(a) * 7;
      if (Math.sin(a) > 0.3) continue;
      glow(g, x, y, 7, NO_G, 0.5);
      g.beginPath(); lock(g, x - 2, y, x - 4, y + 3, x - 8, y + 2 + Math.sin(c.f + i), 3); fo(g, rgba(NO_G, 0.55), 0);
      skull(g, x, y, 2.8);
    }
  },
  hairBack(g, c) { longHair(g, c, c.col.hair, { len: c.toHip + 1.0, w: 1.15, tips: 5, wind: 0.8, jag: true, dark: -0.3 }); },
  torso(g, c) {
    const o = { chest: 0.3 };
    body(g, c, '#120e1a', o);
    clipBody(g, c, () => { // 肋骨の胸当て
      for (let i = 0; i < 4; i++) { const y = -c.T + 4 + i * 2.2; g.beginPath(); g.moveTo(0.8, y); g.quadraticCurveTo(c.S * 0.9, y + 0.4, c.S * 0.9, y + 2); g.moveTo(0.8, y); g.quadraticCurveTo(-c.S * 0.8, y + 0.4, -c.S * 0.8, y + 2); g.strokeStyle = OUT; g.lineWidth = 1.6; g.stroke(); g.strokeStyle = NO_BONE; g.lineWidth = 0.9; g.stroke(); }
      band(g, [0.8, -c.T + 2, 0.8, -c.T * 0.35], 1.2, NO_BONE, 0.7);
    }, o);
    glow(g, 0.8, -c.T * 0.62, 5, NO_G, 0.6);
    belt(g, c, -c.T * 0.3, '#0a0810', 1.8, NO_G);
    // 骨の肩飾り
    for (const s of [-1, 1]) { const x = s * c.S * 0.85 + 0.6, y = -c.T + 0.6; skull(g, x, y, 2.4); for (let k = 0; k < 3; k++) { pl(g, [x - 1 + k, y - 1.8, x - 0.4 + k * 1.2 + s * 0.6, y - 5 - k * 0.6, x + k * 0.8, y - 1.6]); fo(g, NO_BONE, 0.6); } }
  },
  lowerFront(g, c) { // 裂けて霧に溶ける法衣
    const top = -c.T * 0.3, len = c.T * 0.3 + c.leg * 0.95;
    g.save();
    const gr = g.createLinearGradient(0, top, 0, top + len + 4); gr.addColorStop(0, '#120e1a'); gr.addColorStop(0.7, '#0e1a14'); gr.addColorStop(1, rgba('#0e1a14', 0));
    skirt(g, c, { top, len, w0: c.W, flare: c.H + 5, col: '#120e1a', jag: 8, jagD: 4, trail: 5, folds: 3 });
    g.restore();
    for (let i = 0; i < 5; i++) { const t = (c.f * 0.25 + i * 0.2) % 1, x = -c.H - 3 + i * (c.H + 3) * 0.5; ell(g, x, top + len + 2 - t * 4, 2.4 * (1 - t) + 0.5, 1.4, rgba(NO_G, 0.3 * (1 - t))); }
    void gr;
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.4, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.06, 0.2, 0.72, -0.25, 0.25, -0.4, -0.25, -0.2, -0.74, 0.4]);
    locks(g, c, c.col.hair, [[0.9, -0.3, 1.15, 0.4, 1.05, 1.15, 0.32], [0.3, -0.45, 0.55, -0.05, 0.42, 0.15, 0.26]]);
  },
  headwear(g, c) { // 骨の冠（枝角のように伸びる）
    const u = c.u;
    g.strokeStyle = OUT; g.lineWidth = 0.24; g.beginPath(); g.ellipse(0.05, -0.75, 0.95, 0.26, -0.12, Math.PI * 0.98, Math.PI * 2.02); g.stroke();
    g.strokeStyle = NO_BONE; g.lineWidth = 0.15; g.stroke();
    const spikes = [[-0.75, -0.75, -1.15, -1.7, -0.95, -2.1], [-0.35, -0.9, -0.45, -1.9, -0.2, -2.35], [0.1, -0.98, 0.15, -2.0, 0.42, -2.5], [0.55, -0.95, 0.75, -1.8, 1.05, -2.05], [0.88, -0.82, 1.2, -1.4, 1.45, -1.5]];
    for (const [x0, y0, cx, cy, x1, y1] of spikes) { g.beginPath(); lock(g, x0, y0, cx, cy, x1, y1, 0.22); fo(g, lin(g, NO_BONE, x0, y1, x0, y0, 0.2, -0.3), 0.9 * u); }
    for (const [x, y] of [[-0.35, -0.86], [0.55, -0.9]]) { gem(g, x, y, 0.12, NO_G, 0.5 * u); }
  },
  box: [150, 140, 120],
};

// ------------------------------------------------------------
// LR セラフィナ：熾天使。太陽を宿す六枚の翼・回転する二重の光輪・光の帯に変わる長い衣
// ------------------------------------------------------------
const SE_O = '#ff8a3d', SE_G = '#ffcf3f';
function sun(g, x, y, r, rot) {
  glow(g, x, y, r * 3, SE_G, 0.55);
  g.save(); g.translate(x, y); g.rotate(rot);
  for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); pl(g, [-r * 0.25, -r * 0.9, 0, -r * 1.8, r * 0.25, -r * 0.9]); fo(g, '#fff2a0', 0); }
  g.restore();
  ell(g, x, y, r, r, rad(g, '#fff6c0', x, y, r * 1.2, 0.4, -0.2), 0.6);
  ell(g, x, y, r * 0.45, r * 0.45, SE_O);
}
const seraphina = {
  body: { hr: 8.4, torso: 15, leg: 17, sh: 6.2, wa: 4, hip: 4.8, aw: 2.8, lw: 3.1, hover: 10, k: 1.15 },
  face: {
    shape: 'oval', eyes: 'calm', mouth: 'flat', brow: 'soft',
    marks(g, c) { g.save(); g.translate(0.3, -0.2); star(g, 0, 0, 0.13, SE_G, 4, 0.35); g.restore(); },
  },
  stance: 'seraph', motion: 'swing', weapon: 'w_sword_7', wScale: 1.15,
  hero: { fh: [0.62, -0.75], wa: 0.05, bh: [-0.5, 0.25], ff: [0.04, 0], bf: [-0.1, 0.05] },
  legs: { col: '#fff8e8', boot: SE_G, bootH: 0.25 },
  arms: { col: '#fff8e8', gaunt: SE_G, gauntFrom: 0.65, bell: 2.2, bellTrim: SE_G },
  back(g, c) {
    const fl = c.P.flap || 0, r = c.f * 0.2;
    glow(g, 0, -c.T * 0.8, 46, '#ffcf3f', 0.3);
    // 回転する二重の光輪（頭の後ろ）
    const hx = c.hx - 2, hy = c.hy - 2;
    g.save(); g.translate(hx, hy);
    for (const [R, n, rr] of [[c.hr * 2.6, 12, r], [c.hr * 1.9, 8, -r * 1.5]]) {
      g.strokeStyle = rgba(SE_G, 0.5); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
      g.strokeStyle = '#fff6c0'; g.lineWidth = 1; g.stroke();
      for (let i = 0; i < n; i++) { const a = rr + i * TAU / n; pl(g, [Math.cos(a) * (R - 1.4), Math.sin(a) * (R - 1.4), Math.cos(a + 0.06) * (R + 2.6), Math.sin(a + 0.06) * (R + 2.6), Math.cos(a - 0.06) * (R + 2.6), Math.sin(a - 0.06) * (R + 2.6)]); fo(g, '#fff2a0', 0); }
    }
    g.restore();
    // 六枚の翼：上（頭上へ）・中（大きく広げる）・下（足元を覆う）
    const W = [
      { y: -c.T + 1, rot: 1.25, size: 21, s: -1 }, { y: -c.T + 1.5, rot: -1.05, size: 17, s: 1 },
      { y: -c.T + 3, rot: 0.35, size: 27, s: -1 }, { y: -c.T + 3, rot: -0.2, size: 21, s: 1 },
      { y: -c.T * 0.4, rot: -0.75, size: 20, s: -1 }, { y: -c.T * 0.4, rot: 0.85, size: 16, s: 1 },
    ];
    for (const w of W) {
      g.save(); g.translate(w.s < 0 ? -c.S * 0.3 : c.S * 0.15, w.y); g.rotate(w.rot);
      featherWing(g, 0, 0, w.s, w.size, { col: '#fffaf0', col2: '#ffe8c8', n: 6, flap: fl * 0.7, edge2: '#ffcf8a', len: 0.95 });
      g.restore();
    }
    for (const w of W) { // 翼に宿る太陽
      const ox = w.s < 0 ? -c.S * 0.3 : c.S * 0.15, d = w.size * 0.55, a = -w.rot * 0.9 + (w.s < 0 ? Math.PI : 0) + w.s * -0.6;
      sun(g, ox + Math.cos(a) * d * 0.9, w.y + Math.sin(a) * d * 0.9 - w.size * 0.15, 1.6, r * 2 + w.y);
    }
  },
  hairBack(g, c) { longHair(g, c, c.col.hair, { len: c.toHip + 2.2, w: 1.25, tips: 5, wind: 1.1 }); },
  torso(g, c) {
    const o = { chest: 0.5 };
    body(g, c, '#fff8e8', o);
    clipBody(g, c, () => {
      pl(g, [-c.S, -c.T - 1, c.S + 1, -c.T - 1, c.S * 0.8, -c.T + 5, 0.6, -c.T * 0.45, -c.S * 0.8, -c.T + 5]); fo(g, lin(g, SE_G, 0, -c.T, 0, -c.T * 0.45, 0.4, -0.2), 0.8);
      g.strokeStyle = SE_O; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-c.S * 0.8, -c.T + 5); g.lineTo(0.6, -c.T * 0.45); g.lineTo(c.S * 0.8, -c.T + 5); g.stroke();
    }, o);
    sun(g, 0.8, -c.T * 0.62, 1.4, c.f * 0.3);
    belt(g, c, -c.T * 0.32, SE_G, 1.6, null);
  },
  lowerFront(g, c) { // 光の帯に変わる長い衣
    const top = -c.T * 0.32, len = c.T * 0.32 + c.leg * 1.1;
    skirt(g, c, { top, len, w0: c.W, flare: c.H + 6, col: '#ffe8c8', folds: 0, trail: 6, jag: 5, jagD: 4 });
    skirt(g, c, { top, len: len * 0.85, w0: c.W, flare: c.H + 4.6, col: '#fffaf0', hem: SE_G, hemW: 0.9, folds: 4, trail: 5 });
    for (let i = 0; i < 4; i++) { const t = (c.f * 0.3 + i * 0.25) % 1, x = -c.H - 4 + i * (c.H + 4) * 0.66 + wv(c, 3); g.strokeStyle = rgba(SE_G, 0.7 * (1 - t)); g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, top + len); g.lineTo(x - 2 + wv(c, 2), top + len + 4 + t * 6); g.stroke(); }
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.4, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.06, 0.3, 0.78, -0.22, 0.38, -0.4, -0.05, -0.28, -0.45, -0.06, -0.74, 0.4]);
    locks(g, c, c.col.hair, [[0.9, -0.3, 1.15, 0.45, 1.02, 1.3, 0.36], [0.4, -0.5, 0.66, -0.1, 0.55, 0.1, 0.26], [-0.7, -0.2, -0.95, 0.5, -0.85, 1.2, 0.32]]);
    shine(g, c);
  },
  headwear(g, c) { // 小さな太陽の額飾り
    const u = c.u;
    g.strokeStyle = OUT; g.lineWidth = 0.18; g.beginPath(); g.ellipse(0.05, -0.5, 1.02, 0.24, -0.14, Math.PI * 0.95, Math.PI * 2.04); g.stroke();
    g.strokeStyle = SE_G; g.lineWidth = 0.1; g.stroke();
    for (const s of [-1, 1]) { g.save(); g.translate(-0.9, -0.4 + s * 0.12); g.rotate(-0.4 * s - 0.2); pl(g, [0, 0, -0.9, -0.3 * s - 0.1, -0.5, 0.05]); fo(g, '#fffaf0', 0.6 * u); g.restore(); }
  },
  fx(g, c) { for (let i = 0; i < 5; i++) { const t = (c.f * 0.18 + i * 0.2) % 1; sparkle(g, -18 + i * 9 + Math.sin(i * 2) * 3, -12 - t * 46, 1.6 * (1 - t), '#fff6c0'); } },
  box: [190, 160, 136],
};

// ------------------------------------------------------------
// MR ゼノヴァ：星界の覇王。星空を内に抱く体・星座の翼・星の冠・浮かぶ三つの魔法陣（複数の武器）・星雲の下半身
// ------------------------------------------------------------
const ZN_C = '#3df5ff', ZN_N = '#0a0a2a';
const zenova = {
  body: { hr: 8.2, torso: 16, leg: 15, sh: 7, wa: 3.8, hip: 4.4, aw: 2.6, lw: 3, hover: 14, k: 1.2, neck: 1.2, arm: 18 },
  col: { skin: '#2a2a6a' },
  noLegs: true,
  face: {
    shape: 'sharp', eyes: 'glow', mouth: 'flat', brow: 'none', noEar: true, noNose: true,
    marks(g, c) { // 星空の顔・額の第三の目（星）・頬の星座
      const u = c.u;
      g.save(); g.beginPath(); g.ellipse(0, 0.05, 1.0, 1.1, 0, 0, TAU); g.clip();
      for (let i = 0; i < 14; i++) { const x = -0.9 + (i * 0.53) % 1.9, y = -0.8 + (i * 0.37) % 1.8; g.fillStyle = rgba('#ffffff', 0.35 + (i % 3) * 0.2); g.fillRect(x, y, 0.05, 0.05); }
      glow(g, 0.6, 0.7, 0.6, '#7a5aff', 0.35);
      g.restore();
      for (const x of [-0.08, 0.58]) { glow(g, x, 0.26, 0.45, ZN_C, 0.9); ell(g, x, 0.26, 0.16, 0.07, '#e8ffff'); }
      glow(g, 0.3, -0.25, 0.4, ZN_C, 0.8); star(g, 0.3, -0.25, 0.16, '#ffffff', 4, 0.3);
      g.strokeStyle = rgba('#7a5aff', 0.7); g.lineWidth = 0.5 * u; g.beginPath(); g.moveTo(-0.35, 0.5); g.lineTo(-0.2, 0.68); g.lineTo(0.0, 0.62); g.stroke();
      for (const [x, y] of [[-0.35, 0.5], [-0.2, 0.68], [0.0, 0.62]]) ell(g, x, y, 0.04, 0.04, '#ffffff');
    },
  },
  stance: 'cosmic', motion: 'circle', weapon: 'w_circle_6', wScale: 1.1,
  hero: { fh: [0.8, -0.3], bh: [-0.8, -0.2], tilt: -0.05 },
  arms: { kind: 'void', vein: ZN_C, hand: 'claw', handCol: '#c8b8ff', hook(g, c, p) { for (const t of [0.2, 0.5, 0.8]) { const x = p[2] + (p[4] - p[2]) * t, y = p[3] + (p[5] - p[3]) * t; sparkle(g, x, y, 0.8, '#ffffff'); } } },
  back(g, c) {
    glow(g, 0, -c.T * 0.7, 50, '#7a5aff', 0.3);
    // 星座の翼（線と星だけで描かれた翼）
    const fl = c.P.flap || 0;
    for (const s of [-1, 1]) {
      const ox = s < 0 ? -c.S * 0.4 : c.S * 0.2, oy = -c.T + 3, k = s < 0 ? 1 : 0.8, lift = fl * 4;
      const P = [ox, oy, ox + s * 10 * k, oy - 12 * k - lift, ox + s * 22 * k, oy - 20 * k - lift, ox + s * 30 * k, oy - 14 * k - lift, ox + s * 26 * k, oy - 2 * k, ox + s * 30 * k, oy + 8 * k, ox + s * 20 * k, oy + 12 * k, ox + s * 8 * k, oy + 6 * k];
      g.save(); g.globalAlpha = 0.35; smooth(g, P); g.fillStyle = s < 0 ? '#3a2a8a' : '#2a3a8a'; g.fill(); g.restore();
      constellation(g, P.slice(0, 10), ZN_C, 0.9);
      constellation(g, [P[4], P[5], P[10], P[11], P[12], P[13], P[14], P[15]], '#c8b8ff', 0.8);
    }
    // 浮かぶ三つの魔法陣（複数の武器）
    const f = weaponDrawer(c.wid);
    for (let i = 0; i < 3; i++) {
      const a = c.f * 0.35 + i * TAU / 3, x = Math.cos(a) * (c.S + 20), y = -c.T * 0.8 + Math.sin(a) * 10;
      if (!f) break;
      g.save(); g.translate(x, y); g.rotate(c.f * 0.3 + i); g.scale(0.55, 0.55); g.globalAlpha = 0.85; f(g); g.restore();
    }
  },
  hairBack(g, c) { // 星雲の髪（宙に広がる）
    const L = c.toHip + 1.4, d = wv(c, 1.2);
    g.save();
    longHair(g, c, '#1a1a4a', { len: L, w: 1.5, tips: 5, wind: 1.4, fill: (() => { const gr = g.createLinearGradient(-1, -1, 0, L); gr.addColorStop(0, '#2a2a6a'); gr.addColorStop(0.5, '#3a1a6a'); gr.addColorStop(1, rgba('#0a0a2a', 0.2)); return gr; })() });
    for (let i = 0; i < 12; i++) { const x = -1.6 + (i * 0.37) % 1.9 + d * (i / 12), y = -0.6 + (i * 0.71) % L; g.fillStyle = rgba('#ffffff', 0.5 + (i % 3) * 0.2); g.fillRect(x, y, 0.07, 0.07); }
    g.restore();
  },
  torso(g, c) {
    const o = { chest: 0.4 };
    g.save(); body(g, c, ZN_N, o); g.restore();
    clipBody(g, c, () => { starfield(g, -c.S - 2, -c.T - 2, c.S * 2 + 4, c.T + 4, 7, ZN_N); }, o);
    // 星座の輪郭線と胸の核
    constellation(g, [-c.S * 0.7, -c.T + 2, 0.6, -c.T * 0.62, c.S * 0.8, -c.T + 2, 0.6, -c.T * 0.62, 0.4, -c.T * 0.25, -c.W, -c.T * 0.05, 0.4, -c.T * 0.25, c.W + 1, -c.T * 0.05], ZN_C, 0.7);
    glow(g, 0.6, -c.T * 0.62, 7, ZN_C, 0.7); star(g, 0.6, -c.T * 0.62, 2.4, '#ffffff', 4, 0.3, c.f * 0.2);
    // 肩の星の結晶
    for (const s of [-1, 1]) { const x = s * c.S * 0.9 + 0.6, y = -c.T + 0.2; pl(g, [x, y - 4, x + 1.6, y, x, y + 2, x - 1.6, y]); fo(g, lin(g, '#c8b8ff', x, y - 4, x, y + 2, 0.4, -0.2), 0.8); }
  },
  lowerFront(g, c) { // 星雲の下半身（渦を巻いて消える）
    const top = -c.T * 0.25;
    for (let i = 0; i < 3; i++) {
      const w = wv(c, 3) + Math.sin(c.f * 0.6 + i) * 1.5, L = 20 + i * 6;
      const gr = g.createLinearGradient(0, top, 0, top + L); gr.addColorStop(0, i === 1 ? '#3a1a6a' : '#1a1a5a'); gr.addColorStop(0.6, rgba('#2a1a6a', 0.6)); gr.addColorStop(1, rgba('#0a0a2a', 0));
      ribbon(g, [-c.W + i * c.W, top, -c.W * 0.5 + i * c.W * 0.8 + w * 0.4, top + L * 0.4, -c.W + i * c.W * 0.6 + w, top + L * 0.75, -c.W * 1.5 + i * c.W + w * 1.4, top + L], 7 - i, 0.6, gr, 0);
    }
    for (let i = 0; i < 8; i++) { const t = (c.f * 0.15 + i * 0.125) % 1; g.fillStyle = rgba(i % 2 ? '#ffffff' : ZN_C, 0.9 * (1 - t)); g.fillRect(-6 + (i * 1.9) % 12 + wv(c, 3) * t, top + 4 + t * 22, 0.8, 0.8); }
    pl(g, [-c.W - 0.6, top - 1, c.W + 1.4, top - 1.4, c.W + 1, top + 1, -c.W - 0.4, top + 1.2]); fo(g, lin(g, '#c8b8ff', 0, top - 1, 0, top + 1), 0.8);
  },
  headwear(g, c) { // 頭上に浮かぶ星の冠
    const u = c.u, b = Math.sin(c.f * 0.8) * 0.05;
    g.save(); g.translate(0.05, -1.45 + b);
    g.strokeStyle = rgba(ZN_C, 0.6); g.lineWidth = 0.08; g.beginPath(); g.ellipse(0, 0, 1.0, 0.24, -0.1, 0, TAU); g.stroke();
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + c.f * 0.15, x = Math.cos(a) * 1.0, y = Math.sin(a) * 0.24 - 0.12; if (Math.sin(a) > 0.5) continue; glow(g, x, y - 0.25, 0.35, ZN_C, 0.6); star(g, x, y - 0.25, 0.2 + (i % 2) * 0.1, '#ffffff', 4, 0.32); }
    g.restore();
    void u;
  },
  fx(g, c) { for (let i = 0; i < 5; i++) { const t = (c.f * 0.16 + i * 0.2) % 1; sparkle(g, -22 + i * 11, -c.T * 2.6 + t * 30, 1.2 * (1 - t), i % 2 ? ZN_C : '#ffffff'); } },
  box: [200, 176, 150],
};

// ------------------------------------------------------------
// GR アルカディア：創世神。巨大な神紋の光輪・光の刃の六枚翼・床に広がる神域・どこまでも伸びる髪と衣
// ------------------------------------------------------------
const AR_G = '#ffd700', AR_W = '#fffdf5';
const GLYPH = ['ᚠ', 'ᛟ', 'ᚨ', 'ᛉ', 'ᛞ', 'ᚱ', 'ᛗ', 'ᛝ', 'ᚷ', 'ᛒ', 'ᛏ', 'ᛇ'];
const arcadia = {
  body: { hr: 8, torso: 16, leg: 18, sh: 6.4, wa: 4, hip: 4.8, aw: 2.6, lw: 3, hover: 14, k: 1.25, neck: 1.4 },
  face: {
    shape: 'oval', eyes: 'closed', mouth: 'smile', brow: 'soft',
    marks(g, c) { glow(g, 0.3, -0.25, 0.35, AR_G, 0.8); gem(g, 0.3, -0.25, 0.14, '#ffffff', 0.6 * c.u); },
  },
  stance: 'creator', motion: 'circle', weapon: 'w_circle_5', wScale: 1.15,
  hero: { fh: [0.62, -0.62], bh: [-0.62, 0.0], ff: [0.04, 0], bf: [-0.08, 0.05], tilt: -0.08 },
  legs: { col: AR_W, boot: AR_G, bootH: 0.2, shoe: 'bare' },
  arms: { col: AR_W, bell: 3.2, bellTrim: AR_G, puff: 1.05 },
  ground(g, c) { // 床に広がる神域（同心円と神紋）
    g.save(); g.scale(1, 0.28);
    const R = c.art ? 40 : 22, r = c.f * 0.08;
    glow(g, 0, 0, R * 1.4, AR_G, 0.4);
    for (const [rr, a] of [[R, 0.8], [R * 0.75, 0.6], [R * 0.45, 0.5]]) { g.strokeStyle = rgba(AR_G, a); g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.stroke(); }
    g.fillStyle = rgba(AR_G, 0.8); g.font = '7px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) { const a = r + i * TAU / 12; g.fillText(GLYPH[i], Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88); }
    g.restore();
    // 立ち上る光の柱
    const gr = g.createLinearGradient(0, 0, 0, -90); gr.addColorStop(0, rgba('#fff6c0', 0.35)); gr.addColorStop(1, rgba('#fff6c0', 0));
    if (c.art) { g.fillStyle = gr; g.fillRect(-14, -90, 28, 90); }
  },
  back(g, c) {
    const r = c.f * 0.12, hx = c.hx - 1, hy = c.hy - 4, hs = c.art ? 1 : 0.58;
    glow(g, hx, hy, 70 * hs, '#fff6c0', 0.35);
    // 巨大な光輪（三重・神紋入り）。戦闘用（デフォルメ）では予兆表示を隠さないよう小さく薄く
    g.save(); g.translate(hx, hy); g.scale(hs, hs); if (!c.art) g.globalAlpha = 0.7;
    const R = c.T * 2.1 + 18;
    g.strokeStyle = rgba(AR_G, 0.3); g.lineWidth = 7; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
    g.strokeStyle = AR_G; g.lineWidth = 2; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 0.7; g.stroke();
    g.strokeStyle = rgba(AR_G, 0.7); g.lineWidth = 0.6; g.beginPath(); g.arc(0, 0, R - 6, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, R + 4, 0, TAU); g.stroke();
    g.fillStyle = AR_G; g.font = 'bold 6px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) { const a = r + i * TAU / 12; g.save(); g.translate(Math.cos(a) * (R - 3), Math.sin(a) * (R - 3)); g.rotate(a + Math.PI / 2); g.fillText(GLYPH[i], 0, 0); g.restore(); }
    for (let i = 0; i < 24; i++) { const a = -r * 1.4 + i * TAU / 24; pl(g, [Math.cos(a) * (R + 4), Math.sin(a) * (R + 4), Math.cos(a + 0.04) * (R + (i % 2 ? 9 : 14)), Math.sin(a + 0.04) * (R + (i % 2 ? 9 : 14)), Math.cos(a - 0.04) * (R + (i % 2 ? 9 : 14)), Math.sin(a - 0.04) * (R + (i % 2 ? 9 : 14))]); fo(g, rgba('#fff2a0', 0.9), 0); }
    for (let i = 0; i < 6; i++) { const a = r * 2 + i * TAU / 6; ell(g, Math.cos(a) * R, Math.sin(a) * R, 2, 2, rad(g, '#ffffff', Math.cos(a) * R, Math.sin(a) * R, 2.4), 0.6); }
    g.restore();
    // 光の刃でできた六枚の翼
    const fl = c.P.flap || 0;
    for (const s of [-1, 1]) {
      g.save(); g.translate(s < 0 ? -c.S * 0.3 : c.S * 0.15, -c.T + 3);
      for (let i = 0; i < 3; i++) {
        const a = (s < 0 ? Math.PI : 0) + s * (-0.75 + i * 0.6 - fl * 0.15), L = (s < 0 ? 34 : 26) - i * 4;
        g.save(); g.rotate(a);
        pl(g, [0, -1.6, L * 0.3, -3.2, L, 0, L * 0.3, 3.2, 0, 1.6]);
        const gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, rgba('#ffffff', 0.95)); gr.addColorStop(0.6, rgba('#fff2c0', 0.7)); gr.addColorStop(1, rgba(AR_G, 0.15));
        fo(g, gr, 0.5);
        g.strokeStyle = rgba(AR_G, 0.9); g.lineWidth = 0.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.95, 0); g.stroke();
        g.restore();
      }
      g.restore();
    }
    // 衣の長い引き裾（後ろへ流れる）
    const w = wv(c, 6);
    g.save(); g.globalAlpha = 0.9;
    pl(g, [-c.W, -c.T * 0.3, -c.H - 10 + w, c.leg * 0.9, -c.H - 26 + w * 1.6, c.leg * 1.25, -c.H - 30 + w * 2, c.leg * 1.05, -c.H - 14 + w, c.leg * 0.6, c.W, -c.T * 0.3]);
    fo(g, lin(g, '#fff0c0', 0, -c.T * 0.3, -30, c.leg, 0.2, -0.2), 0.8);
    g.restore();
  },
  hairBack(g, c) { // 足元まで届き、宙を流れる髪
    const L = c.toHip + 4.2, d = wv(c, 2.2);
    longHair(g, c, '#ffffff', { len: L, w: 1.4, tips: 6, wind: 2.2, dark: -0.18, fill: (() => { const gr = g.createLinearGradient(0, -1, 0, L); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#fff6e0'); gr.addColorStop(1, '#ffe8b0'); return gr; })() });
    g.strokeStyle = rgba(AR_G, 0.6); g.lineWidth = 0.06;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-0.6 - i * 0.2, 0.5); g.quadraticCurveTo(-1.2 - i * 0.3 + d * 0.5, L * 0.5, -1.4 + d - i * 0.2, L - 0.6); g.stroke(); }
  },
  torso(g, c) {
    const o = { chest: 0.4 };
    body(g, c, AR_W, o);
    clipBody(g, c, () => {
      pl(g, [0.0, -c.T - 1, 2.8, -c.T - 1, 2.0, 1, 0.8, 1]); fo(g, lin(g, '#fff0c0', 0, -c.T, 0, 0), 0.5);
      g.strokeStyle = AR_G; g.lineWidth = 0.6; for (const x of [0.0, 2.8]) { g.beginPath(); g.moveTo(x, -c.T - 1); g.lineTo(x * 0.7 + 0.8, 1); g.stroke(); }
    }, o);
    gem(g, 1.4, -c.T * 0.66, 1.6, '#ffffff');
    glow(g, 1.4, -c.T * 0.66, 5, AR_G, 0.6);
    // 肩から垂れる神紋の帯
    const w = wv(c, 5);
    for (const [x0, k] of [[-c.S * 0.8, 1], [c.S * 0.8, 0.7]]) {
      ribbon(g, [x0, -c.T + 1, x0 - 4 + w * 0.3, -c.T * 0.4, x0 - 2 + w * 0.7, 2, x0 - 7 + w, 12 * k, x0 - 4 + w * 1.4, 20 * k], 2.4, 1.6, rgba('#fffaf0', 0.95), 0.7);
      g.fillStyle = AR_G; g.font = '2.6px serif'; g.textAlign = 'center';
      for (let i = 0; i < 3; i++) g.fillText(GLYPH[(i * 5 + (k === 1 ? 0 : 2)) % 12], x0 - 3 + w * 0.5 + i * 0.6, -c.T * 0.3 + i * 6);
    }
    belt(g, c, -c.T * 0.3, AR_G, 1.4, null);
  },
  lowerFront(g, c) {
    const top = -c.T * 0.3, len = c.T * 0.3 + c.leg * 1.15;
    skirt(g, c, { top, len, w0: c.W, flare: c.H + 6.5, col: '#fff0c0', folds: 0, trail: 7 });
    skirt(g, c, { top, len: len * 0.9, w0: c.W, flare: c.H + 5.2, col: AR_W, hem: AR_G, hemW: 1.0, folds: 5, trail: 6 });
  },
  hairFront(g, c) {
    cap(g, c, '#ffffff', [-1.06, 0.4, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.06, 0.4, 0.8, -0.18, 0.5, -0.38, 0.0, -0.4, -0.42, -0.1, -0.74, 0.4]);
    locks(g, c, '#ffffff', [[0.9, -0.3, 1.18, 0.6, 1.0, 1.6, 0.36], [-0.75, -0.2, -1.0, 0.6, -0.85, 1.5, 0.34]]);
    g.strokeStyle = rgba(AR_G, 0.5); g.lineWidth = 0.08; g.beginPath(); g.ellipse(0.05, -0.62, 0.72, 0.22, -0.12, Math.PI * 1.12, Math.PI * 1.86); g.stroke();
  },
  headwear(g, c) { // 額の光の冠
    const u = c.u;
    g.strokeStyle = OUT; g.lineWidth = 0.18; g.beginPath(); g.ellipse(0.05, -0.55, 1.03, 0.25, -0.14, Math.PI * 0.95, Math.PI * 2.04); g.stroke();
    g.strokeStyle = AR_G; g.lineWidth = 0.1; g.stroke();
    for (let i = 0; i < 5; i++) { const a = Math.PI * (1.15 + i * 0.17), x = 0.05 + Math.cos(a) * 1.03, y = -0.55 + Math.sin(a) * 0.25; pl(g, [x - 0.06, y, x, y - 0.35 - (i === 2 ? 0.25 : 0), x + 0.06, y]); fo(g, AR_G, 0.4 * u); }
  },
  fx(g, c) { for (let i = 0; i < 6; i++) { const t = (c.f * 0.15 + i * 0.166) % 1; sparkle(g, -24 + i * 10, -8 - t * 56, 1.8 * (1 - t), i % 2 ? '#ffffff' : '#fff2a0'); } },
  box: [170, 176, 150],
};

export const DESIGNS_C = { ur_chronoa: chronoa, ur_raizel: raizel, ur_noir: noir, lr_seraphina: seraphina, mr_zenova: zenova, gr_arcadia: arcadia };
void shade; void halo; void hairGrad; void crown; void body;
