// =============================================================
// キャラクター個別デザイン（31人）
//   body  : 体格（頭の半径 hr・胴 torso・脚 leg・肩幅 sh・腰 wa/hip・腕/脚の太さ aw/lw・
//           全体倍率 k・浮遊 hover・前傾 hunch）
//   face  : 輪郭・目・口・眉・印
//   stance/motion : 構え（待機姿勢）と攻撃モーションの種類
//   weapon: 手に持つ武器（装備デザインID またはキャラ専用ID）
//   各フック（back / hairBack / torso / lowerBack / lowerFront / headBack / hairFront /
//   headwear / preArm / front / fx）で、そのキャラだけの形を描く。
//   髪・頭部のフックは「頭の半径 = 1」の座標系（線幅は c.u 倍）。
// =============================================================
import {
  OUT, TAU, shade, rgba, lin, rad, fo, smooth, pl, lock, band, curve, ell, glow, sparkle, star,
  skirt, cape, demonWing, pauldron,
  body, clipBody, belt, ribbon, hairGrad, cap, locks, shine, wv, rr2, headClip,
} from './charKit.js';
import { DESIGNS_A } from './charDesignsA.js';
import { DESIGNS_B } from './charDesignsB.js';
import { DESIGNS_C } from './charDesignsC.js';
export { ribbon };

// ------------------------------------------------------------
// N リオ：見習い剣士。逆立った髪と長いマフラーの少年
// ------------------------------------------------------------
const lio = {
  body: { hr: 10.5, torso: 12.5, leg: 13, sh: 6.6, wa: 4.8, hip: 5.2, aw: 3.2, lw: 3.6 },
  face: { shape: 'oval', eyes: 'round', mouth: 'grin', brow: 'soft', marks(g, c) { g.save(); g.translate(0.82, 0.5); g.rotate(-0.3); pl(g, [-0.16, -0.08, 0.16, -0.08, 0.16, 0.08, -0.16, 0.08]); fo(g, '#f4e0c0', 0.8 * c.u); g.strokeStyle = 'rgba(160,120,80,0.6)'; g.lineWidth = 0.6 * c.u; g.beginPath(); g.moveTo(-0.05, -0.08); g.lineTo(-0.05, 0.08); g.moveTo(0.05, -0.08); g.lineTo(0.05, 0.08); g.stroke(); g.restore(); } },
  stance: 'ready', motion: 'swing', weapon: 'w_sword_1',
  hero: { fh: [0.72, -0.2], wa: 0.35, bh: [-0.4, 0.6], ff: [0.4, 0], bf: [-0.36, 0], lean: 0.06 },
  legs: { col: '#6a4a2a', boot: '#5a3a20', bootH: 0.5, cuff: '#7a5a3a' },
  arms: { kind: 'short', col: '#3d7a4f' },
  armF: { kind: 'short', col: '#3d7a4f', gaunt: '#8a5a32', gauntFrom: 0.5, hook(g, c, p) { pauldron(g, p[0] + 0.4, p[1] - 0.2, 3.4, '#8a5a32', { trim: '#c9a227' }); } },
  back(g, c) { // マフラーのなびく端
    const w = wv(c, 9), y = -c.T - 0.2;
    ribbon(g, [0, y, -4, y + 2, -9 + w * 0.5, y + 3.5 + c.sway * 0.8, -15 + w, y + 6 - (c.wind || 0) * 3], 3.2, 2.2, lin(g, '#9fe870', 0, y - 2, 0, y + 8), 1);
    ribbon(g, [0, y + 1, -3, y + 4, -7 + w * 0.4, y + 7 + c.sway, -11 + w * 0.8, y + 10 - (c.wind || 0) * 2], 2.6, 1.8, lin(g, '#7ad050', 0, y, 0, y + 10), 1);
  },
  hairBack(g, c) {
    locks(g, c, c.col.hair, [[-0.6, -0.6, -1.3, -0.9, -1.6, -0.48, 0.55], [-0.9, -0.1, -1.5, 0.1, -1.62, 0.48, 0.5], [-0.8, 0.3, -1.2, 0.62, -1.2, 0.9, 0.4]]);
  },
  torso(g, c) {
    body(g, c, c.col.out, { chest: 0.5 });
    clipBody(g, c, () => {
      pl(g, [-2.2, -c.T - 1, 0.6, -c.T + 4.4, 3.2, -c.T - 1]); fo(g, '#f0e6cc', 0.8);
      band(g, [-c.S * 0.85, -c.T + 2, c.W + 1, -c.T * 0.22], 1.8, '#6a4428', 0.9);
    }, { chest: 0.5 });
    belt(g, c, -c.T * 0.3, '#5a3a1e', 2.2, '#d8b040');
    // 首に巻いたマフラー
    ell(g, 0.6, -c.T - 0.3, c.S * 0.55, 1.8, lin(g, '#9fe870', 0, -c.T - 2, 0, -c.T + 1.5), 1);
  },
  lowerFront(g, c) {
    skirt(g, c, { top: -c.T * 0.3 + 2, len: 5.2, w0: c.W + 0.3, flare: c.H + 2.2, col: c.col.out, folds: 2, scallop: 3, scallopD: 1.2 });
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair);
    locks(g, c, c.col.hair, [
      [0.2, -0.9, 0.95, -0.72, 1.28, -0.22, 0.55], [0.0, -0.78, 0.62, -0.28, 0.92, 0.0, 0.45], [-0.3, -0.78, 0.04, -0.2, 0.14, 0.06, 0.4],
      [0.1, -1.0, 0.3, -1.55, 0.8, -1.68, 0.46], [-0.35, -1.0, -0.42, -1.58, -0.04, -1.8, 0.42], [-0.7, -0.75, -1.05, -1.3, -0.8, -1.5, 0.38],
    ]);
    shine(g, c);
  },
  box: [96, 92, 78],
};

// ------------------------------------------------------------
// N ガロ：鉱山の戦士。小さな頭・樽の胸・極太の腕・短い脚・坑夫の兜とランプ・髭
// ------------------------------------------------------------
const garo = {
  body: { hr: 8.6, torso: 15.5, leg: 10, sh: 11, wa: 9.6, hip: 8.6, aw: 6, lw: 5.6, neck: 0.3, neckW: 1.7, k: 1.06, headFwd: 0.6, arm: 12.5 },
  face: {
    shape: 'square', eyes: 'narrow', brow: 'thick', browCol: '#3a2410', mouth: 'none', noNose: true,
    marks(g, c) {
      const hc = c.col.hair, u = c.u;
      smooth(g, [-0.6, 0.32, -0.66, 0.78, -0.25, 1.22, 0.32, 1.5, 0.86, 1.12, 1.02, 0.62, 0.9, 0.46, 0.6, 0.62, 0.3, 0.56, 0.0, 0.62, -0.3, 0.42]);
      fo(g, hairGrad(g, hc), 1.1 * u);
      g.strokeStyle = rgba('#000000', 0.25); g.lineWidth = 0.7 * u;
      for (const x of [-0.2, 0.15, 0.5]) { g.beginPath(); g.moveTo(x, 0.7); g.quadraticCurveTo(x + 0.05, 1.0, x + 0.15, 1.25); g.stroke(); }
      ell(g, 0.34, 1.5, 0.1, 0.1, '#d8a040', 0.7 * u);
      g.beginPath(); lock(g, 0.62, 0.56, 0.3, 0.64, 0.04, 0.82, 0.18); lock(g, 0.7, 0.56, 0.95, 0.62, 1.12, 0.78, 0.16); fo(g, shade(hc, 0.1), 0.9 * u);
      ell(g, 0.8, 0.42, 0.16, 0.14, rad(g, shade(c.col.skin, -0.06), 0.8, 0.4, 0.2), 0.9 * u);
      g.beginPath(); g.moveTo(0.35, 0.78); g.quadraticCurveTo(0.5, 0.88, 0.66, 0.76); g.strokeStyle = OUT; g.lineWidth = 1.2 * u; g.stroke();
    },
  },
  stance: 'shoulder', motion: 'heavy', weapon: 'axe_garo', wScale: 1.15, heavy: true, wBehind: true,
  hero: { fh: [0.62, 0.35], wa: 0.75, bh: 'grip:9' },
  legs: { col: '#5a4a3a', thick: 1.2, boot: '#3a2a1a', bootH: 0.55, bootW: 1.3, cuff: '#6a5040', shoeS: 1.2 },
  arms: { kind: 'bare', gaunt: '#6a4a2a', gauntFrom: 0.55 },
  back(g, c) { // 背負ったつるはしと縄
    g.save(); g.translate(-c.S * 0.3, -c.T * 0.45); g.rotate(-0.5);
    band(g, [0, 8, 0, -16], 2, '#8a5a32', 1.2);
    g.beginPath(); g.moveTo(-9, -13); g.quadraticCurveTo(0, -20, 9, -13); g.lineTo(8, -12); g.quadraticCurveTo(0, -17.5, -8, -12); g.closePath(); fo(g, lin(g, '#8a909c', 0, -19, 0, -12), 1);
    g.restore();
    ell(g, -c.S * 0.75, -c.T * 0.35, 4.2, 3.4, null, 0); g.strokeStyle = OUT; g.lineWidth = 2.6; g.stroke(); g.strokeStyle = '#c8b080'; g.lineWidth = 1.4; g.stroke();
  },
  hairBack(g, c) { locks(g, c, c.col.hair, [[-0.8, 0.0, -1.2, 0.3, -1.18, 0.62, 0.5], [-0.6, 0.2, -0.9, 0.55, -0.82, 0.78, 0.4]]); },
  torso(g, c) {
    const o = { chest: 1.8, ww: 1.04 };
    body(g, c, c.col.skin, o);
    clipBody(g, c, () => {
      // 革の胴着（前が開いて胸元が見える）
      pl(g, [-c.S * 1.2, -c.T - 2, -0.6, -c.T - 2, 1.6, -c.T * 0.45, 1.4, 2, -c.S * 1.2, 2]); fo(g, lin(g, c.col.out, -c.S, -c.T, 0, 0), 1);
      pl(g, [c.S * 1.4, -c.T - 2, 3.4, -c.T - 2, 2.6, -c.T * 0.45, 3.4, 2, c.S * 1.4, 2]); fo(g, lin(g, shade(c.col.out, 0.08), 0, -c.T, c.S, 0), 1);
      g.strokeStyle = '#d8c8a0'; g.lineWidth = 0.7; for (let y = -c.T + 3; y < -c.T * 0.4; y += 2.6) { g.beginPath(); g.moveTo(0.6, y); g.lineTo(3, y + 1.2); g.moveTo(3, y); g.lineTo(0.6, y + 1.2); g.stroke(); }
      g.strokeStyle = rgba('#5a3418', 0.5); g.lineWidth = 0.6; for (const [x, y] of [[1.8, -c.T + 3], [2.4, -c.T + 5.5], [1.5, -c.T + 7]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.5, y + 1); g.stroke(); }
      // 肩の毛皮
      for (const s of [-1, 1]) ell(g, s * c.S * 0.8, -c.T + 1.4, 3.4, 2.2, '#c8b090', 0.8);
    }, o);
    belt(g, c, -c.T * 0.24, '#3a2414', 3.2, '#9aa0aa', 1.05);
    rr2(g, -c.W - 0.2, -c.T * 0.24 + 2, 4.4, 4.6, '#6a4a2a');
  },
  headwear(g, c) { // 坑夫の兜とランプ
    const u = c.u;
    glow(g, 1.5, -0.5, 1.5, '#ffd27a', 0.45);
    g.beginPath(); g.moveTo(-1.12, -0.05); g.bezierCurveTo(-1.15, -1.45, 1.15, -1.45, 1.12, -0.05); g.closePath();
    fo(g, lin(g, '#d89a2a', -1, -1.3, 1, 0, 0.35, -0.35), 1.2 * u);
    ell(g, 0, -0.05, 1.32, 0.2, lin(g, '#b07a1a', 0, -0.2, 0, 0.15), 1.1 * u);
    g.strokeStyle = rgba('#5a3a08', 0.5); g.lineWidth = 0.08; g.beginPath(); g.moveTo(-0.1, -1.05); g.lineTo(-0.1, -0.1); g.stroke();
    g.beginPath(); g.moveTo(-0.6, -0.7); g.lineTo(-0.45, -0.55); g.moveTo(0.3, -0.95); g.lineTo(0.42, -0.82); g.stroke();
    pl(g, [0.72, -0.78, 1.1, -0.82, 1.18, -0.42, 0.76, -0.36]); fo(g, '#5a5a62', 1 * u);
    ell(g, 1.16, -0.6, 0.12, 0.22, rad(g, '#fff6c0', 1.16, -0.6, 0.24), 0.9 * u);
  },
  box: [104, 90, 78],
};

// ------------------------------------------------------------
// N ポム：見習い召喚士。とても小さな体・大きな頭・ぶかぶかのスモック・精霊の友達
// ------------------------------------------------------------
const pomu = {
  body: { hr: 11.6, torso: 8, leg: 7.4, sh: 4.6, wa: 4.6, hip: 5, aw: 2.8, lw: 3.0, neck: 0.3, arm: 8.6 },
  face: { shape: 'child', eyes: 'big', mouth: 'open', blush: true, ey: 0.3, eh: 0.38 },
  stance: 'hug', motion: 'book', weapon: 'w_tome_1', wScale: 1.25, tomeTilt: -0.05,
  hero: { fh: [0.6, 0.1], bh: [-0.35, -0.2], ff: [0.2, 0.08], bf: [-0.2, 0] },
  legs: { col: '#ffffff', boot: '#ffb3d1', bootH: 0.3 },
  arms: { col: '#f4f0ff', puff: 1.3, bell: 2.6, bellTrim: '#ffb3d1', hand: 'mitt' },
  hairBack(g, c) {
    smooth(g, [-1.1, 0.9, -1.25, 0.0, -0.95, -0.85, 0.0, -1.18, 0.9, -0.9, 1.15, -0.1, 0.95, 0.85, 0.3, 0.6, -0.4, 0.75]);
    fo(g, hairGrad(g, c.col.hair), 1.2 * c.u);
  },
  torso(g, c) {
    const o = { chest: 0.4, ww: 1.08, sw: 1.05 };
    body(g, c, '#f4f0ff', o);
    clipBody(g, c, () => { for (const y of [-c.T * 0.55, -c.T * 0.25]) ell(g, 1.6, y, 0.8, 0.8, '#ffb3d1', 0.6); }, o);
    // 丸い大きな襟とリボン
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0.6, -c.T - 0.4); g.quadraticCurveTo(s * c.S * 1.1 + 0.6, -c.T - 0.6, s * c.S * 0.9 + 0.6, -c.T + 3); g.quadraticCurveTo(s * 2 + 0.6, -c.T + 3.6, 0.6, -c.T + 1); g.closePath(); fo(g, lin(g, '#ffd6e8', 0, -c.T, 0, -c.T + 3), 0.9); }
    for (const s of [-1, 1]) { pl(g, [1.4, -c.T + 1.4, 1.4 + s * 3, -c.T - 0.4, 1.4 + s * 3, -c.T + 3.2]); fo(g, '#ff7ab0', 0.8); }
    ell(g, 1.4, -c.T + 1.4, 0.9, 0.9, '#ff5a98', 0.7);
  },
  lowerFront(g, c) {
    skirt(g, c, { top: -c.T * 0.42, len: c.T * 0.42 + c.leg * 0.5, w0: c.W * 1.08, flare: c.H + 4, col: '#f4f0ff', hem: '#ffb3d1', hemW: 1.3, folds: 3, scallop: 4, scallopD: 1.4 });
  },
  hairFront(g, c) {
    const hc = c.col.hair;
    smooth(g, [-1.0, 0.25, -1.08, -0.5, -0.5, -1.08, 0.3, -1.12, 0.95, -0.7, 1.12, 0.0, 0.96, 0.14, 0.78, -0.08, 0.58, 0.1, 0.36, -0.1, 0.1, 0.08, -0.16, -0.1, -0.42, 0.12, -0.66, -0.02]);
    fo(g, hairGrad(g, hc), 1.2 * c.u);
    locks(g, c, hc, [[0.9, -0.2, 1.16, 0.4, 1.0, 0.95, 0.42], [-0.8, -0.1, -1.0, 0.5, -0.86, 0.98, 0.4]]);
    shine(g, c, -0.65, 0.66);
    // 芽のアホ毛（精霊と話せるしるし）
    curve(g, 0.05, -1.1, 0.0, -1.5, 0.3, -1.7, 0.09, '#5ab84a', 0.06);
    for (const s of [-1, 1]) { g.save(); g.translate(0.3, -1.7); g.rotate(s * 0.9); ell(g, 0, -0.18, 0.1, 0.2, '#7ad86a', 0.7 * c.u); g.restore(); }
    star(g, 0.78, -0.62, 0.16, '#ffe14d', 5, 0.45);
  },
  front(g, c) { // 光の精霊
    const b = Math.sin(c.f / 4 * TAU) * 1.4, x = c.S + 10 + (c.art ? 5 : 0), y = c.hy - c.hr * 1.1 + b;
    glow(g, x, y, 10, '#fff6c0', 0.55);
    const pts = []; for (let i = 0; i < 10; i++) { const a = i * TAU / 10, r = i % 2 ? 4.2 : 4.9; pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.92); }
    smooth(g, pts); fo(g, rad(g, '#fffbe8', x, y, 5.5, 0.5, -0.1), 0.9);
    for (const s of [-1, 1]) { g.save(); g.translate(x + s * 1.6, y - 4.3); g.rotate(s * 0.7); ell(g, 0, -1.2, 0.9, 1.7, '#8ae07a', 0.6); g.restore(); }
    ell(g, x + 0.6, y - 0.2, 0.45, 0.7, '#3a2a3a'); ell(g, x + 2.6, y - 0.2, 0.45, 0.7, '#3a2a3a');
    ell(g, x - 0.4, y + 1.2, 0.7, 0.35, rgba('#ff8aa8', 0.6)); ell(g, x + 3.2, y + 1.2, 0.6, 0.3, rgba('#ff8aa8', 0.6));
    sparkle(g, x - 5, y - 4 - b, 1.2, '#ffffff');
  },
  box: [92, 84, 72],
};

// ------------------------------------------------------------
// R ジーク：墓守の死霊術師。痩せた長身・前傾・深いフード・ランタンの大鎌・鬼火
// ------------------------------------------------------------
const zeke = {
  body: { hr: 9.0, torso: 15.5, leg: 15, sh: 6.0, wa: 4.0, hip: 4.6, aw: 2.8, lw: 3.0, hunch: 0.1, headFwd: 0.8 },
  col: { skin: '#d8d0c8' },
  face: {
    shape: 'long', eyes: 'glow', eyeCol: '#7cff9a', mouth: 'flat', noEar: true,
    marks(g, c) { g.strokeStyle = rgba('#3a2a4a', 0.5); g.lineWidth = 1.2 * c.u; for (const x of [-0.06, 0.56]) { g.beginPath(); g.arc(x, 0.3, 0.2, 0.3, 2.8); g.stroke(); } },
  },
  stance: 'reaper', motion: 'sweep', weapon: 'w_scythe_2', wScale: 1.1,
  hero: { fh: [0.55, 0.3], wa: -0.6, bh: [0.45, -0.3], lean: 0.12 },
  legs: { col: '#2a2433', kind: 'wrap', wrap: '#4a4458', boot: '#1a1420', bootH: 0.32 },
  arms: { col: '#2a2433', bell: 2.6, puff: 1.0 },
  back(g, c) { cape(g, c, { len: c.T * 0.95, w: c.S * 1.45, col: '#18141f', tatter: 7, flow: 7, dy: 0 }); },
  headBack(g, c) {
    smooth(g, [-1.3, 0.95, -1.5, -0.1, -1.2, -1.05, -0.25, -1.55, 0.7, -1.38, 1.25, -0.75, 1.3, 0.1]);
    fo(g, lin(g, '#2a2433', -1, -1.5, 1, 1), 1.2 * c.u);
    ell(g, 0.25, 0.25, 0.95, 1.05, '#0e0a14');
  },
  torso(g, c) {
    const o = { chest: 0.3 };
    body(g, c, '#2a2433', o);
    clipBody(g, c, () => {
      band(g, [c.S * 0.8, -c.T + 1.5, -c.W - 1, -c.T * 0.15], 2, '#4a3a30', 0.9);
      for (let i = 0; i < 3; i++) { const t = 0.25 + i * 0.25, x = c.S * 0.8 + (-c.W - 1 - c.S * 0.8) * t, y = -c.T + 1.5 + (c.T * 0.85) * t; pl(g, [x - 0.8, y - 1.6, x + 0.8, y - 1.6, x + 0.8, y + 1, x - 0.8, y + 1]); fo(g, rgba('#7cff9a', 0.85), 0.6); }
    }, o);
    belt(g, c, -c.T * 0.25, '#1a1420', 1.8, '#9a9aa8');
    // 立てた襟
    pl(g, [-c.S * 0.7, -c.T + 0.5, -c.S * 0.75, -c.T - 4.5, -1, -c.T - 2.4, 1.2, -c.T - 4.8, c.S * 0.7, -c.T - 3.2, c.S * 0.6, -c.T + 0.5]);
    fo(g, lin(g, '#3a3248', 0, -c.T - 5, 0, -c.T + 1), 1);
  },
  lowerBack(g, c) {
    skirt(g, c, { top: -c.T * 0.3, len: c.T * 0.3 + c.leg * 0.86, w0: c.W, flare: c.H + 4, col: '#1f1a28', jag: 7, jagD: 3.4, trail: 4, folds: 2 });
  },
  lowerFront(g, c) {
    const w = wv(c, 2.5);
    pl(g, [c.W * 0.3, -c.T * 0.3, c.W + 0.6, -c.T * 0.3, c.H + 2 + w, c.leg * 0.7, c.H + 0.6 + w, c.leg * 0.62, c.H - 0.6 + w, c.leg * 0.76, c.W * 0.4 + w, c.leg * 0.6]);
    fo(g, lin(g, '#2a2433', 0, -c.T * 0.3, 0, c.leg), 1);
  },
  headwear(g, c) { // フードの縁と顔の影
    const u = c.u;
    g.save(); headClip(g); const gr = g.createLinearGradient(0, -1, 0, 0.6); gr.addColorStop(0, 'rgba(10,6,16,0.9)'); gr.addColorStop(1, 'rgba(10,6,16,0)'); g.fillStyle = gr; g.fillRect(-1.2, -1.2, 2.4, 1.8); g.restore();
    glow(g, -0.06, 0.24, 0.42, '#7cff9a', 0.7); glow(g, 0.56, 0.24, 0.36, '#7cff9a', 0.7);
    ell(g, -0.06, 0.24, 0.13, 0.06, '#e8fff0'); ell(g, 0.56, 0.24, 0.1, 0.05, '#e8fff0');
    locks(g, c, '#4a4a5a', [[0.2, -0.75, 0.55, -0.3, 0.6, 0.12, 0.3], [-0.1, -0.7, 0.1, -0.25, 0.0, 0.1, 0.26], [0.5, -0.7, 0.9, -0.3, 1.0, 0.02, 0.24]]);
    g.beginPath();
    g.moveTo(-1.28, 1.0); g.quadraticCurveTo(-1.45, -0.6, -0.4, -1.42); g.quadraticCurveTo(0.7, -1.55, 1.3, -0.65); g.quadraticCurveTo(1.45, -0.2, 1.22, 0.15);
    g.lineTo(1.0, -0.05); g.quadraticCurveTo(1.05, -0.7, 0.4, -1.0); g.quadraticCurveTo(-0.6, -1.05, -0.95, -0.2); g.quadraticCurveTo(-1.05, 0.5, -0.85, 1.05); g.closePath();
    fo(g, lin(g, '#3a3248', -1, -1.4, 1, 1), 1.2 * u);
    g.strokeStyle = rgba('#000000', 0.3); g.lineWidth = 0.6 * u; g.beginPath(); g.moveTo(-0.9, -0.6); g.quadraticCurveTo(-0.2, -1.2, 0.8, -1.1); g.stroke();
    ell(g, -0.95, 0.95, 0.16, 0.16, '#d8d0c0', 0.8 * u);
  },
  front(g, c) { // 鬼火
    for (let i = 0; i < 2; i++) {
      const a = c.f * 0.9 + i * Math.PI, x = -c.S - 4 + Math.cos(a) * 3 + i * (c.S * 2 + 10), y = -c.T * 0.7 + Math.sin(a) * 2 - i * 6;
      glow(g, x, y, 6, '#7cff9a', 0.6);
      g.beginPath(); lock(g, x, y + 1.6, x - 0.4, y - 1, x - 0.8 + Math.sin(a) * 0.6, y - 4, 2.6); fo(g, rgba('#c8ffd8', 0.9), 0);
    }
  },
  box: [100, 96, 82],
};

// ------------------------------------------------------------
// LR アビス：深淵の魔剣士。巨大な角・悪魔の翼・尾・背中から生える第三の腕と影の刃
// ------------------------------------------------------------
const abyss = {
  body: { hr: 9.0, torso: 16, leg: 17, sh: 8.8, wa: 5, hip: 5.4, aw: 3.6, lw: 3.8, k: 1.12 },
  col: { skin: '#e0d0d8' },
  face: {
    shape: 'sharp', eyes: 'sharp', eyeCol: '#ff1f3d', mouth: 'fang', brow: 'angry',
    marks(g, c) { g.strokeStyle = rgba('#ff1f3d', 0.75); g.lineWidth = 0.9 * c.u; g.beginPath(); g.moveTo(-0.3, 0.42); g.lineTo(-0.42, 0.62); g.lineTo(-0.34, 0.8); g.moveTo(-0.42, 0.62); g.lineTo(-0.6, 0.7); g.stroke(); },
  },
  stance: 'demon', motion: 'swing', weapon: 'w_sword_5', wScale: 1.15,
  hero: { fh: [0.85, 0.05], wa: 1.35, bh: [-0.35, 0.6], ff: [0.42, 0], bf: [-0.4, 0], lean: 0.1 },
  legs: { col: '#0a0a14', knee: '#2a1a24', boot: '#1a1018', bootH: 0.62, shoe: 'claw' },
  arms: { col: '#14101c', gaunt: '#2a1a24', gauntFrom: 0.35, elbow: '#3a0a18', hand: 'claw', handCol: '#2a1a24' },
  armF: {
    col: '#14101c', gaunt: '#2a1a24', gauntFrom: 0.35, elbow: '#3a0a18', hand: 'claw', handCol: '#2a1a24',
    hook(g, c, p) { pauldron(g, p[0] + 0.3, p[1] - 0.6, 4.6, '#2a1a24', { spikes: 3, spikeCol: '#4a1020', trim: '#ff1f3d' }); },
  },
  back(g, c) {
    glow(g, 0, -c.T * 0.5, 34, '#ff1f3d', 0.25);
    const fl = c.P.flap || 0;
    demonWing(g, -c.S * 0.4, -c.T + 3, -1, 36, { col: '#1a0010', bone: '#3a0a18', flap: fl, tear: true });
    demonWing(g, c.S * 0.2, -c.T + 2, 1, 26, { col: '#14000c', bone: '#2a0612', flap: fl * 0.8 });
    // 尾
    const w = wv(c, 6);
    ribbon(g, [-c.H * 0.5, -1, -8, 4, -14 + w * 0.4, 10, -20 + w, 6 - c.sway], 3, 1.2, lin(g, '#1a0010', -20, 0, 0, 10), 1);
    const tx = -20 + w, ty = 6 - c.sway;
    pl(g, [tx + 1, ty + 1.5, tx - 3, ty - 3, tx - 5, ty + 2.5]); fo(g, '#3a0a18', 0.9);
    // 第三の腕（影）と影の刃
    const atk = c.anim === 'attack' || c.anim === 'combo';
    const sx = -c.S * 0.3, sy = -c.T + 4;
    const tgt = atk && c.f >= 1 ? [c.S * 2.2, -c.T + 2] : [-c.S * 1.5, -c.T - 12];
    const mx = (sx + tgt[0]) / 2 - 4, my = (sy + tgt[1]) / 2 + (atk && c.f >= 1 ? -6 : 3);
    band(g, [sx, sy, mx, my, tgt[0], tgt[1]], 3.4, '#1a0a14', 1.4);
    g.strokeStyle = rgba('#ff1f3d', 0.8); g.lineWidth = 0.6; g.beginPath(); g.moveTo(sx, sy); g.lineTo(mx, my); g.lineTo(tgt[0], tgt[1]); g.stroke();
    g.save(); g.translate(tgt[0], tgt[1]); g.rotate(atk && c.f >= 1 ? 1.9 : -0.5);
    glow(g, 0, -12, 14, '#ff1f3d', 0.35);
    pl(g, [0, -26, 2.4, -20, 1.6, -14, 3, -8, 1.2, -2, -1.2, -2, -2.4, -9, -1.4, -15, -2.6, -21]); fo(g, lin(g, '#2a0010', -3, -26, 3, 0, 0.2, -0.5), 1);
    g.strokeStyle = '#ff1f3d'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -24); g.lineTo(0.4, -4); g.stroke();
    g.restore();
    for (let i = -1; i <= 1; i++) curve(g, tgt[0], tgt[1], tgt[0] + i * 1.5 + 1, tgt[1] + 2, tgt[0] + i * 2 + 2, tgt[1] + 3.5, 0.9, '#3a0a18', 0.9);
  },
  hairBack(g, c) {
    const L = c.toWaist + 0.4, w = wv(c, 0.8);
    const pts = [-0.5, -0.95, -1.15, -0.3, -1.25, 1.2, -1.3 + w, L - 0.4, -1.0 + w, L + 0.3, -0.7 + w, L - 0.2, -0.35 + w, L + 0.5, -0.1 + w, L - 0.3, 0.2 + w * 0.8, L * 0.85, 0.15, 1.6, -0.1, 0.6];
    pl(g, pts); fo(g, hairGrad(g, c.col.hair), 1.2 * c.u);
    g.strokeStyle = rgba('#ff1f3d', 0.25); g.lineWidth = 0.08; g.beginPath(); g.moveTo(-0.8, 0.4); g.lineTo(-0.9 + w, L - 0.6); g.stroke();
  },
  torso(g, c) {
    const o = { chest: 0.8 };
    body(g, c, '#0a0a14', o);
    clipBody(g, c, () => {
      pl(g, [-c.S, -c.T + 1, c.S + 1, -c.T + 1, c.W + 1.4, -c.T * 0.45, 1, -c.T * 0.32, -c.W - 1, -c.T * 0.45]); fo(g, lin(g, '#2a1a24', 0, -c.T, 0, -c.T * 0.3), 1);
      g.strokeStyle = '#ff1f3d'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-c.W, -c.T * 0.45); g.lineTo(1, -c.T * 0.32); g.lineTo(c.W + 1.4, -c.T * 0.45); g.stroke();
      for (let y = -c.T * 0.28; y < 0; y += 2.6) { g.strokeStyle = rgba('#3a2a3a', 0.9); g.lineWidth = 0.7; g.beginPath(); g.moveTo(-c.W, y); g.lineTo(c.W + 1, y); g.stroke(); }
    }, o);
    glow(g, 1.4, -c.T * 0.62, 6, '#ff1f3d', 0.7);
    pl(g, [1.4, -c.T * 0.62 - 2.6, 3.2, -c.T * 0.62, 1.4, -c.T * 0.62 + 2.6, -0.4, -c.T * 0.62]); fo(g, rad(g, '#ff1f3d', 1.4, -c.T * 0.62, 3, 0.6, -0.3), 0.8);
    // 棘の立ち襟（裏地は赤）
    pl(g, [-c.S * 0.75, -c.T + 0.6, -c.S * 0.95, -c.T - 5.5, -c.S * 0.3, -c.T - 2.6, 0, -c.T - 6, c.S * 0.4, -c.T - 3, c.S * 0.75, -c.T - 5, c.S * 0.65, -c.T + 0.6]);
    fo(g, lin(g, '#4a0a18', 0, -c.T - 6, 0, -c.T + 1), 1);
    belt(g, c, -c.T * 0.22, '#1a1018', 2, '#ff1f3d');
  },
  lowerBack(g, c) {
    skirt(g, c, { top: -c.T * 0.35, len: c.T * 0.35 + c.leg * 0.9, w0: c.W, flare: c.H + 5.5, col: '#0a0a14', jag: 8, jagD: 4, trail: 5, folds: 2 });
  },
  lowerFront(g, c) {
    const w = wv(c, 2);
    pl(g, [c.W * 0.2, -c.T * 0.22, c.W + 0.8, -c.T * 0.22, c.H + 2.6 + w, c.leg * 0.45, c.H + 1 + w, c.leg * 0.4, c.H - 0.4 + w, c.leg * 0.5, c.W * 0.3 + w, c.leg * 0.32]);
    fo(g, lin(g, '#14101c', 0, 0, 0, c.leg * 0.5), 1);
    g.strokeStyle = '#ff1f3d'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(c.W + 0.8, -c.T * 0.22); g.lineTo(c.H + 2.6 + w, c.leg * 0.45); g.stroke();
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.08, 0.5, -1.15, -0.32, -0.8, -0.95, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.05, 0.12, 0.6, -0.22, 0.0, -0.36, -0.5, -0.1, -0.76, 0.5]);
    locks(g, c, c.col.hair, [[0.3, -0.85, 0.75, -0.45, 0.96, -0.04, 0.42], [0.05, -0.8, 0.3, -0.35, 0.26, 0.32, 0.24], [-0.3, -0.8, -0.2, -0.3, -0.4, -0.04, 0.34], [0.6, -0.8, 1.12, -0.3, 1.2, 0.6, 0.26], [-0.6, -0.7, -0.85, -0.2, -0.95, 0.5, 0.3]]);
    shine(g, c);
  },
  headwear(g, c) { // 巨大な角
    const u = c.u;
    const horn = (pts, col) => { smooth(g, pts); fo(g, (() => { const gr = g.createLinearGradient(pts[0], pts[1], pts[8], pts[9]); gr.addColorStop(0, '#1a1018'); gr.addColorStop(0.7, '#3a1020'); gr.addColorStop(1, col); return gr; })(), 1.2 * u); };
    horn([0.2, -0.9, -0.3, -1.6, -0.2, -2.5, 0.4, -3.1, 0.75, -3.25, 0.35, -2.6, 0.25, -1.75, 0.6, -1.05], '#a01030');
    horn([-0.5, -0.75, -1.3, -1.25, -1.65, -2.3, -1.25, -3.15, -0.9, -3.35, -1.15, -2.5, -0.95, -1.6, -0.15, -0.95], '#ff1f3d');
    g.strokeStyle = rgba('#000000', 0.45); g.lineWidth = 0.9 * u;
    for (let i = 1; i <= 4; i++) { const t = i / 5; g.beginPath(); g.moveTo(-0.5 - t * 1.0, -0.8 - t * 1.9); g.lineTo(-0.15 - t * 0.9, -1.0 - t * 1.6); g.stroke(); }
    for (const s of [0.75, 0.95]) { g.beginPath(); lock(g, s, -0.7, s + 0.25, -0.95, s + 0.55, -1.0, 0.16); fo(g, '#2a1020', 0.8 * u); }
  },
  fx(g, c) { for (let i = 0; i < 4; i++) { const t = ((c.f * 0.37 + i * 0.29) % 1), x = -10 + i * 7 + Math.sin(i * 3 + c.f) * 2, y = -4 - t * 30; g.fillStyle = rgba('#ff1f3d', 0.7 * (1 - t)); g.fillRect(x, y, 1.2, 1.2); } },
  box: [150, 124, 106],
};

// ------------------------------------------------------------
// EX ヴォイド・ゼロ：終焉の虚神。人の形をなぞる骨白の殻片と、その隙間の虚無。
//   顔は縦の裂け目一つ、砕けた黒い光輪、周回する刃。脚は無く、虚無の布が垂れる。
// ------------------------------------------------------------
const BONE = '#e8e2d0', VOIDC = '#0a0810', SLIT = '#ff1f3d';
const voidzero = {
  body: { hr: 8.2, torso: 17, leg: 15, sh: 8, wa: 3.8, hip: 4.4, aw: 2.4, lw: 3, hover: 12, k: 1.18, neck: 2.4, arm: 19 },
  col: { skin: '#1a1620' },
  face: { shape: 'none' },
  noLegs: true, noNeck: true,
  stance: 'void', motion: 'sweep', weapon: 'w_scythe_8', wScale: 1.3,
  hero: { fh: [0.8, -0.1], bh: [-0.75, 0.05], tilt: 0.1 },
  attack: [{ bh: [-0.6, 0.3] }, { bh: [-0.7, 0.4] }, { bh: [-0.5, 0.6] }],
  arms: { kind: 'void', vein: SLIT, hand: 'claw', handCol: BONE },
  armF: {
    kind: 'void', vein: SLIT, hand: 'claw', handCol: BONE,
    hook(g, c, p) { for (const t of [0.35, 0.7]) { const x = p[2] + (p[4] - p[2]) * t, y = p[3] + (p[5] - p[3]) * t; pl(g, [x - 2, y - 1.4, x + 2.2, y - 2.2, x + 1.6, y + 1.6, x - 1.6, y + 1.2]); fo(g, lin(g, BONE, x, y - 2, x, y + 2), 0.8); } },
  },
  back(g, c) {
    // 空間の亀裂
    g.save(); g.strokeStyle = rgba('#ffffff', 0.75); g.lineWidth = 0.7;
    for (const [x, y, s] of [[-22, -c.T - 18, 1], [20, -c.T + 4, -1], [-18, -4, 1]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3 * s, y + 4); g.lineTo(x + 1 * s, y + 7); g.lineTo(x + 5 * s, y + 12); g.stroke(); glow(g, x + 2 * s, y + 6, 6, '#ffffff', 0.15); }
    g.restore();
    // 砕けた光輪
    const hx = c.hx, hy = c.hy - c.hr * 0.25, R = c.hr * 2.3, rot = c.f * 0.12;
    glow(g, hx, hy, R * 1.3, SLIT, 0.18);
    for (let i = 0; i < 7; i++) {
      const a0 = rot + i * TAU / 7 + 0.12, a1 = a0 + TAU / 7 - 0.32, off = (i % 3) * 1.2;
      g.beginPath(); g.arc(hx, hy, R + off, a0, a1);
      g.strokeStyle = OUT; g.lineWidth = 4.2; g.stroke(); g.strokeStyle = '#2a0a12'; g.lineWidth = 2.6; g.stroke(); g.strokeStyle = SLIT; g.lineWidth = 0.6; g.stroke();
    }
    // 頭から伸びる黒い触手（髪の代わり）
    for (let i = 0; i < 4; i++) {
      const w = wv(c, 3) + Math.sin(c.f * 0.8 + i) * 1.5, bx = hx - c.hr * 0.4, by = hy - c.hr * 0.2 + i * 2;
      ribbon(g, [bx, by, bx - 6 - i * 2, by - 4 + i * 3, bx - 12 - i * 3 + w, by - 2 + i * 6, bx - 18 - i * 2 + w * 1.5, by + 4 + i * 8], 3, 0.6, VOIDC, 0.8);
    }
    // 背後を周回する刃
    for (let i = 0; i < 2; i++) {
      const a = c.f * 0.5 + i * Math.PI, x = Math.cos(a) * (c.S + 14), y = -c.T * 0.6 + Math.sin(a) * 6;
      g.save(); g.translate(x, y); g.rotate(a + 1.2);
      g.beginPath(); g.arc(0, 0, 9, -1.2, 1.4); g.arc(3, 0, 7.5, 1.3, -1.1, true); g.closePath(); fo(g, lin(g, BONE, -9, -9, 9, 9, 0.3, -0.4), 0.9);
      g.strokeStyle = SLIT; g.lineWidth = 0.5; g.beginPath(); g.arc(0, 0, 8.4, -1.0, 1.2); g.stroke();
      g.restore();
    }
  },
  torso(g, c) {
    const T = c.T, S = c.S;
    band(g, [0.4, 0, 0.6, -T - 1, c.hx * 0.8, c.hy + c.hr * 0.9], 1.8, VOIDC, 1.2); // 背骨
    glow(g, 0.8, -T * 0.55, 9, SLIT, 0.55);
    pl(g, [0.8, -T * 0.55 - 5, 1.6, -T * 0.55, 0.8, -T * 0.55 + 5, 0, -T * 0.55]); fo(g, '#ff8a9a', 0);
    // 胸の殻（左右に割れた肋骨の板）
    const plate = (pts) => { pl(g, pts); fo(g, lin(g, BONE, -S, -T, S, 0, 0.25, -0.45), 1); };
    plate([-0.8, -T + 1, -S * 0.95, -T + 2, -S * 0.75, -T * 0.55, -0.6, -T * 0.42, -0.4, -T * 0.6]);
    plate([2.2, -T + 0.6, S * 1.05, -T + 1.8, S * 0.95, -T * 0.56, 2.4, -T * 0.4, 2.0, -T * 0.6]);
    g.strokeStyle = rgba('#000000', 0.45); g.lineWidth = 0.6;
    for (let i = 1; i <= 3; i++) { const y = -T + 1 + i * T * 0.12; g.beginPath(); g.moveTo(2.6, y); g.lineTo(S * 0.9, y + 0.6); g.moveTo(-1, y); g.lineTo(-S * 0.8, y + 0.6); g.stroke(); }
    // 腹の殻片（間に隙間）
    for (let i = 0; i < 3; i++) { const y = -T * 0.36 + i * 2.8, w = c.W * (1 - i * 0.12); pl(g, [-w + 0.6, y, w + 1.2, y - 0.4, w + 0.6, y + 1.9, -w + 1, y + 2.1]); fo(g, lin(g, shade(BONE, -0.1), 0, y, 0, y + 2), 0.8); }
    // 宙に浮く肩の殻
    for (const s of [-1, 1]) { const x = s * S * 0.9 + 0.6, y = -T - 1.5; pl(g, [x - 3.4, y + 2, x - s * 0.8, y - 3.4, x + 3.2, y + 1.6, x, y + 3.2]); fo(g, lin(g, BONE, x, y - 3, x, y + 3), 0.9); }
  },
  lowerFront(g, c) { // 腰から垂れる虚無の布（下へ行くほど消える）
    for (let i = 0; i < 7; i++) {
      const x = -c.W + i * (c.W * 2 + 1) / 6, w = wv(c, 2.5) + Math.sin(c.f * 0.9 + i * 1.3) * 1.2;
      const len = 12 + (i % 3) * 5;
      const gr = g.createLinearGradient(0, 0, 0, len + 2); gr.addColorStop(0, VOIDC); gr.addColorStop(0.7, rgba('#0a0810', 0.7)); gr.addColorStop(1, rgba('#0a0810', 0));
      ribbon(g, [x, 0, x + w * 0.3, len * 0.4, x + w * 0.8, len * 0.75, x + w, len], 2.6, 0.6, gr, 0);
      if (i === 2 || i === 5) { g.strokeStyle = rgba(SLIT, 0.7); g.lineWidth = 0.4; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w * 0.8, len * 0.75); g.stroke(); }
    }
    pl(g, [-c.W - 0.6, -1.4, c.W + 1.6, -1.8, c.W + 1.2, 0.6, -c.W - 0.4, 0.8]); fo(g, lin(g, BONE, 0, -2, 0, 1), 0.9);
  },
  headwear(g, c) { // 仮面：縦の裂け目一つ
    const u = c.u;
    smooth(g, [0, -1.35, 0.85, -0.85, 1.0, 0.1, 0.6, 1.05, 0.08, 1.45, -0.5, 1.05, -0.85, 0.1, -0.68, -0.9]);
    fo(g, VOIDC, 1.2 * u);
    smooth(g, [0.08, -1.2, 0.78, -0.78, 0.9, 0.08, 0.56, 0.95, 0.12, 1.3, -0.36, 0.95, -0.66, 0.08, -0.52, -0.8]);
    fo(g, rad(g, BONE, -0.1, -0.4, 1.6, 0.3, -0.3), 1 * u);
    pl(g, [0.62, -0.95, 0.88, -0.6, 0.66, -0.55]); fo(g, VOIDC, 0);
    glow(g, 0.2, 0.1, 0.75, SLIT, 0.8);
    pl(g, [0.2, -0.45, 0.3, 0.1, 0.2, 0.62, 0.1, 0.1]); fo(g, '#000000', 0);
    g.strokeStyle = SLIT; g.lineWidth = 1 * u; g.beginPath(); g.moveTo(0.2, -0.38); g.lineTo(0.22, 0.55); g.stroke();
    g.strokeStyle = rgba('#3a3040', 0.7); g.lineWidth = 0.6 * u; g.beginPath(); g.moveTo(0.28, 0.6); g.lineTo(0.4, 0.95); g.lineTo(0.32, 1.2); g.moveTo(0.14, -0.42); g.lineTo(-0.1, -0.85); g.stroke();
  },
  fx(g, c) {
    for (let i = 0; i < 6; i++) { const t = (c.f * 0.21 + i * 0.17) % 1, x = -14 + i * 6 + Math.sin(i * 2.3 + c.f) * 3, y = -c.I.hover - 4 - t * 40; g.fillStyle = i % 2 ? rgba('#0a0810', 0.8 * (1 - t)) : rgba(SLIT, 0.7 * (1 - t)); g.fillRect(x, y, 1.4, 1.4); }
  },
  box: [170, 160, 136],
};

// ------------------------------------------------------------
// 未個別化キャラの仮デザイン（外見データから組み立てる）
// ------------------------------------------------------------
const ROBE = new Set(['mage', 'summoner', 'necro', 'divine', 'primordial', 'creator', 'chrono']);
const KIND_WEAPON = { sword: 'w_sword_2', greatsword: 'w_greatsword_2', dagger: 'w_dagger_1', spear: 'w_spear_1', bow: 'w_bow_2', staff: 'w_staff_2', tome: 'w_tome_2', scythe: 'w_scythe_1', circle: 'w_circle_2', axe: 'axe_garo', hammer: 'hammer_bolg', fist: 'fist_kaito' };
const KIND_STANCE = { sword: ['ready', 'swing'], greatsword: ['shoulder', 'heavy'], dagger: ['crouch', 'stab'], spear: ['lance', 'thrust'], bow: ['archer', 'draw'], staff: ['castReady', 'cast'], tome: ['grimoire', 'book'], scythe: ['reaper', 'sweep'], circle: ['conductor', 'circle'], axe: ['shoulder', 'heavy'], hammer: ['brute', 'heavy'], fist: ['brawler', 'punch'] };
export function fallbackDesign(def) {
  const L = def.look || {}, robe = ROBE.has(def.cls);
  const [stance, motion] = KIND_STANCE[L.weapon] || ['ready', 'swing'];
  return {
    body: { hr: 10, torso: 13, leg: 13, sh: 6.6, wa: 4.6, hip: 5.2 },
    face: { shape: 'oval', eyes: 'round', mouth: 'smile', brow: 'soft' },
    stance, motion, weapon: KIND_WEAPON[L.weapon] || 'w_sword_1',
    legs: { boot: '#3a2a30' }, arms: {},
    back(g, c) { if (L.cape) cape(g, c, { len: c.T + c.leg * 0.5, col: L.cape }); },
    torso(g, c) { body(g, c, c.col.out); belt(g, c, -c.T * 0.3, shade(c.col.out, -0.4), 2, c.col.trim); },
    lowerFront(g, c) { if (robe) skirt(g, c, { top: -c.T * 0.3, len: c.T * 0.3 + c.leg * 0.8, w0: c.W, flare: c.H + 3, col: c.col.out }); },
    hairBack(g, c) { if (L.hairStyle === 'long') { pl(g, [-0.9, -0.5, -1.2, 1.5, -0.9, c.toWaist, 0.2, c.toWaist * 0.8, 0.2, 0.5]); fo(g, hairGrad(g, c.col.hair), 1.2 * c.u); } },
    hairFront(g, c) { cap(g, c, c.col.hair); shine(g, c); },
  };
}

export const DESIGNS = Object.assign({
  n_lio: lio, n_garo: garo, n_pomu: pomu, r_zeke: zeke, lr_abyss: abyss, ex_voidzero: voidzero,
}, DESIGNS_A, DESIGNS_B, DESIGNS_C);
