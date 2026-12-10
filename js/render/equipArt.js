// =============================================================
// 装備アイコン（武器81種・防具/装飾45種）
//   武器は render/weaponArt.js の個別デザインを、形に合わせて自動で拡大・中央寄せする。
//   防具・装飾は名前に合わせて1つずつ設計（色違いの使い回しはしない）。
//   画像素材 assets/weapons/{装備ID}.png・assets/equipment/{装備ID}.png があれば
//   呼び出し側（ui/components.js）がそちらを優先する。
// =============================================================
import { rgba } from '../core/util.js';
import { RARITIES, tierOf } from '../data/rarity.js';
import { weaponDrawer, weaponKindOf, ell, rr, poly, radial, OUT } from './weaponArt.js';

const TAU = Math.PI * 2;
const C = {
  cloth: ['#b8a888', '#e0d4b8', '#7a6a50'], leather: ['#8a5a32', '#c08e5c', '#4a2e16'], steel: ['#b4c0d4', '#ffffff', '#5e6c86'],
  silver: ['#dce4f2', '#ffffff', '#8890a8'], gold: ['#e0a820', '#fff4b8', '#7a4e08'], dragon: ['#c8482a', '#ff9a6a', '#5a1008'],
  dark: ['#2a1a30', '#6a4a7a', '#08040c'], astral: ['#2a3aa8', '#9ab0ff', '#0a0a3a'], holy: ['#fff4d8', '#ffffff', '#d0a040'],
  void: ['#100810', '#4a2030', '#000000'], wind: ['#7af0c8', '#e8fff4', '#2a8a6a'], thunder: ['#ffd23a', '#ffffff', '#a07a00'],
};
function lg(g, m, x0, y0, x1, y1) { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, m[1]); gr.addColorStop(0.5, m[0]); gr.addColorStop(1, m[2]); return gr; }
function P(g, pts) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); }
function fs(g, fill, lw = 1.2) { g.fillStyle = fill; g.fill(); g.strokeStyle = OUT; g.lineWidth = lw; g.stroke(); }
function gem(g, x, y, r, c) { poly(g, [x, y - r, x + r * 0.85, y, x, y + r, x - r * 0.85, y], radial(g, x, y, r * 1.3, '#ffffff', c), OUT, 0.7); }
function star(g, x, y, r, c, n = 4, k = 0.35) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = c; g.fill(); }
function aura(g, x, y, r, c, a = 0.5) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(c, a)); gr.addColorStop(1, rgba(c, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
function wing(g, x, y, s, col, edge, n = 4) {
  for (let i = n - 1; i >= 0; i--) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * (8 + i * 3), y - 6 - i * 3, x + s * (12 + i * 2.6), y - 2 - i * 4); g.quadraticCurveTo(x + s * (6 + i * 2), y - i, x, y + 2); g.closePath(); g.fillStyle = i % 2 ? col : '#ffffff'; g.fill(); g.strokeStyle = edge; g.lineWidth = 0.6; g.stroke(); }
}

// ---- 頭 ----
const HEAD = [
  (g) => { // 布の頭巾
    g.beginPath(); g.moveTo(-13, 12); g.quadraticCurveTo(-17, -12, 0, -15); g.quadraticCurveTo(17, -12, 13, 12); g.quadraticCurveTo(9, 2, 0, 3); g.quadraticCurveTo(-9, 2, -13, 12); g.closePath(); fs(g, lg(g, C.cloth, -13, -15, 13, 12));
    g.strokeStyle = 'rgba(80,60,40,0.6)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-6, -12); g.quadraticCurveTo(-2, -4, -8, 6); g.stroke();
    g.beginPath(); g.moveTo(10, 8); g.quadraticCurveTo(16, 12, 14, 18); g.strokeStyle = OUT; g.lineWidth = 2.4; g.stroke(); g.strokeStyle = C.cloth[0]; g.lineWidth = 1.2; g.stroke();
  },
  (g) => { // 革の兜：耳当て付き
    g.beginPath(); g.moveTo(-13, 4); g.quadraticCurveTo(-14, -14, 0, -14); g.quadraticCurveTo(14, -14, 13, 4); g.closePath(); fs(g, lg(g, C.leather, -13, -14, 13, 4));
    for (const s of [-1, 1]) { P(g, [s * 13, 2, s * 9, 2, s * 9, 14, s * 13, 12]); fs(g, lg(g, C.leather, 0, 2, 0, 14), 1); }
    g.strokeStyle = '#3a2214'; g.lineWidth = 0.8; for (const x of [-6, 0, 6]) { g.beginPath(); g.moveTo(x, -13); g.quadraticCurveTo(x * 1.3, -5, x * 1.4, 3); g.stroke(); }
    rr(g, -14, 1, 28, 3, 1, '#5a3a22', OUT, 0.8);
  },
  (g) => { // 騎士の兜：面頬のスリット・羽飾り
    g.beginPath(); g.moveTo(14, -8); g.quadraticCurveTo(22, -14, 18, -24); g.quadraticCurveTo(14, -16, 8, -14); g.closePath(); fs(g, '#3a5ad8', 0.8);
    g.beginPath(); g.moveTo(-12, 14); g.lineTo(-13, -4); g.quadraticCurveTo(-13, -16, 0, -16); g.quadraticCurveTo(13, -16, 13, -4); g.lineTo(12, 14); g.closePath(); fs(g, lg(g, C.steel, -13, -16, 13, 14));
    g.fillStyle = '#1a1a2a'; g.fillRect(-9, -3, 18, 2.2); for (let i = 0; i < 4; i++) g.fillRect(-6 + i * 4, 3, 1.6, 6);
    g.fillStyle = '#c9a227'; g.fillRect(-1, -16, 2, 13);
  },
  (g) => { // 星詠みの冠：細い額冠と大きな星
    aura(g, 0, -4, 16, '#fff0a0', 0.35);
    g.beginPath(); g.ellipse(0, 4, 15, 6, 0, Math.PI * 0.95, Math.PI * 0.05, true); g.strokeStyle = OUT; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = C.gold[0]; g.lineWidth = 2; g.stroke();
    star(g, 0, -4, 9, OUT, 5, 0.42); star(g, 0, -4, 8, '#ffd34f', 5, 0.42); star(g, 0, -4, 3.6, '#fff8d0', 5, 0.42);
    for (const s of [-1, 1]) { star(g, s * 10, 2, 3, '#ffd34f', 4, 0.3); gem(g, s * 14, 6, 1.6, '#9fb0ff'); }
  },
  (g) => { // 焔竜の兜：竜の角と炎のたてがみ
    aura(g, 0, -4, 18, '#ff6b3d', 0.35);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 9, -10); g.quadraticCurveTo(s * 22, -14, s * 20, -27); g.quadraticCurveTo(s * 16, -16, s * 7, -14); g.closePath(); fs(g, lg(g, C.gold, 0, -27, 0, -10), 1); }
    g.beginPath(); g.moveTo(-2, -15); g.quadraticCurveTo(-6, -24, 0, -26); g.quadraticCurveTo(-1, -20, 3, -19); g.quadraticCurveTo(4, -24, 8, -22); g.quadraticCurveTo(5, -16, 2, -14); g.closePath(); fs(g, '#ff8a2a', 0.8);
    g.beginPath(); g.moveTo(-13, 12); g.lineTo(-14, -2); g.quadraticCurveTo(-13, -16, 0, -16); g.quadraticCurveTo(13, -16, 14, -2); g.lineTo(13, 12); g.lineTo(5, 8); g.lineTo(0, 13); g.lineTo(-5, 8); g.closePath(); fs(g, lg(g, C.dragon, -14, -16, 14, 13));
    g.strokeStyle = 'rgba(60,10,0,0.6)'; g.lineWidth = 0.7; for (let y = -10; y < 8; y += 4) for (let x = -9; x < 10; x += 5) { g.beginPath(); g.arc(x + (y % 8 ? 2.5 : 0), y, 2.2, 0, Math.PI); g.stroke(); }
    ell(g, -5, -2, 2, 1.2, '#ffe14d', OUT, 0.6); ell(g, 5, -2, 2, 1.2, '#ffe14d', OUT, 0.6);
  },
  (g) => { // 覇王の冠：アーチ付きの大冠・宝石・十字
    P(g, [-15, 12, -16, -4, -10, 0, -5, -8, 0, -2, 5, -8, 10, 0, 16, -4, 15, 12]); fs(g, lg(g, C.gold, 0, -8, 0, 12));
    g.beginPath(); g.moveTo(-14, -2); g.quadraticCurveTo(0, -26, 14, -2); g.strokeStyle = OUT; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = C.gold[0]; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#8a0a2a'; g.beginPath(); g.moveTo(-12, -2); g.quadraticCurveTo(0, -22, 12, -2); g.closePath(); g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1;
    rr(g, -1, -24, 2, 7, 0.6, C.gold[0], OUT, 0.6); rr(g, -3.4, -22, 6.8, 2, 0.6, C.gold[0], OUT, 0.6);
    rr(g, -15, 6, 30, 5, 1.5, '#f8f0e0', OUT, 0.8); for (let i = 0; i < 6; i++) g.fillRect(-13 + i * 5, 7.6, 1, 1.6);
    gem(g, 0, 1, 3.2, '#d81a3a'); gem(g, -8, 2, 2, '#3a8aff'); gem(g, 8, 2, 2, '#3aff8a');
  },
  (g) => { // 星界の宝冠：宙に浮く宝石と軌道のティアラ
    aura(g, 0, -6, 18, '#3df5ff', 0.35);
    g.beginPath(); g.ellipse(0, 6, 15, 6, 0, Math.PI, 0, true); g.strokeStyle = OUT; g.lineWidth = 3.6; g.stroke(); g.strokeStyle = C.astral[1]; g.lineWidth = 2.2; g.stroke();
    P(g, [-6, 2, 0, -12, 6, 2, 0, 0]); fs(g, lg(g, C.astral, 0, -12, 0, 2), 0.9);
    g.strokeStyle = rgba('#9ff8ff', 0.85); g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, -10, 14, 4, 0, 0, TAU); g.stroke();
    for (const [x, y, r] of [[-14, -10, 2.2], [14, -10, 2.2], [0, -20, 3], [-7, -16, 1.4], [7, -16, 1.4]]) gem(g, x, y, r, '#3df5ff');
  },
  (g) => { // 創世の神冠：光輪と翼の冠
    aura(g, 0, -6, 20, '#fff0a0', 0.5);
    g.strokeStyle = '#ffd700'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(0, -16, 13, 4, 0, 0, TAU); g.stroke();
    for (const s of [-1, 1]) wing(g, s * 9, 2, s, '#fff4d8', 'rgba(210,170,60,0.9)', 4);
    P(g, [-12, 10, -12, -2, -6, 2, -3, -8, 0, -2, 3, -8, 6, 2, 12, -2, 12, 10]); fs(g, lg(g, C.holy, 0, -8, 0, 10));
    g.fillStyle = '#ffd700'; g.fillRect(-12, 6, 24, 2.4); gem(g, 0, 2, 2.8, '#ffffff');
  },
  (g) => { // 終焉の冠：砕けて浮遊する黒い棘冠
    aura(g, 0, -2, 18, '#ff1f3d', 0.4);
    const sp = [[-13, -6], [-7, -14], [0, -20], [7, -14], [13, -6]];
    sp.forEach(([x, y], i) => { const off = i % 2 ? -3 : 0; P(g, [x - 2.6, 4 + off, x, y + off, x + 2.6, 4 + off]); fs(g, lg(g, C.void, 0, y, 0, 4), 0.9); g.strokeStyle = '#ff1f3d'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, y + off + 3); g.lineTo(x, 2 + off); g.stroke(); });
    for (const [a0, a1, dy] of [[0.1, 1.2, 0], [1.4, 2.2, 2], [2.4, 3.0, -1]]) { g.beginPath(); g.ellipse(0, 7 + dy, 15, 5, 0, a0, a1); g.strokeStyle = OUT; g.lineWidth = 3.6; g.stroke(); g.strokeStyle = '#2a0a14'; g.lineWidth = 2.2; g.stroke(); }
    ell(g, 0, -4, 3.4, 2.2, '#000', '#ff1f3d', 1); ell(g, 0, -4, 0.8, 1.8, '#ff1f3d');
  },
];

// ---- 胴 ----
function torso(g, m, w = 13) { P(g, [-w - 2, -11, -7, -14, 0, -9, 7, -14, w + 2, -11, w, -2, w - 2, -3, w - 2, 15, -w + 2, 15, -w + 2, -3, -w, -2]); fs(g, lg(g, m, -w, -14, w, 15)); }
const BODY = [
  (g) => { // 布の服：素朴なチュニックと紐
    torso(g, C.cloth); g.strokeStyle = '#7a6a50'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-3, -11); g.lineTo(0, -4); g.lineTo(3, -11); g.stroke();
    g.strokeStyle = '#5a4a30'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-11, 6); g.lineTo(11, 6); g.stroke(); poly(g, [0, 6, -2, 12, 2, 12], '#5a4a30');
  },
  (g) => { // 革の鎧：ベストと交差ベルト
    torso(g, C.leather, 12);
    g.strokeStyle = '#3a2214'; g.lineWidth = 2; g.beginPath(); g.moveTo(-10, -9); g.lineTo(10, 12); g.stroke(); g.strokeStyle = '#c0a070'; g.lineWidth = 0.6; g.stroke();
    rr(g, -11, 5, 22, 3, 1, '#3a2214', OUT, 0.6); rr(g, -2, 4.6, 4, 3.8, 0.8, '#c0c8d8', OUT, 0.5);
    for (const [x, y] of [[-7, -6], [7, -6], [-7, 0], [7, 0]]) ell(g, x, y, 0.8, 0.8, '#c0c8d8');
  },
  (g) => { // 騎士の鎧：胸当てと大きな肩当て
    torso(g, C.steel, 12);
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 13, -9, 7, 5.4, s * 0.3, Math.PI, 0); g.closePath(); fs(g, lg(g, C.steel, 0, -14, 0, -6), 1); g.strokeStyle = '#c9a227'; g.lineWidth = 0.9; g.beginPath(); g.ellipse(s * 13, -9, 5.4, 4, s * 0.3, Math.PI, 0); g.stroke(); }
    g.strokeStyle = 'rgba(40,50,80,0.6)'; g.lineWidth = 0.8; for (const y of [2, 7, 12]) { g.beginPath(); g.moveTo(-10, y); g.quadraticCurveTo(0, y + 2, 10, y); g.stroke(); }
    g.fillStyle = '#2a4aa8'; g.fillRect(-2, -8, 4, 8);
  },
  (g) => { // 聖銀の鎧：十字の紋章と白いマント
    g.beginPath(); g.moveTo(-14, -10); g.quadraticCurveTo(-20, 6, -16, 18); g.lineTo(16, 18); g.quadraticCurveTo(20, 6, 14, -10); g.closePath(); fs(g, '#f4f0ff', 0.9);
    torso(g, C.silver, 12);
    g.fillStyle = '#ffd34f'; g.fillRect(-1.4, -7, 2.8, 16); g.fillRect(-6, -2, 12, 2.8);
    gem(g, 0, -0.6, 2.2, '#9fd8ff');
    for (const s of [-1, 1]) { g.strokeStyle = '#ffd34f'; g.lineWidth = 1; g.beginPath(); g.moveTo(s * 11, -10); g.quadraticCurveTo(s * 13, 2, s * 10, 14); g.stroke(); }
  },
  (g) => { // 竜鱗の鎧：鱗と背の棘
    for (const x of [-8, -3, 2, 7]) poly(g, [x, -12, x + 2.5, -19, x + 5, -12], '#ff9a6a', OUT, 0.7);
    torso(g, C.dragon, 12);
    g.strokeStyle = 'rgba(60,10,0,0.65)'; g.lineWidth = 0.8; for (let y = -8; y < 14; y += 4) for (let x = -9; x < 10; x += 5) { g.beginPath(); g.arc(x + (y % 8 ? 2.5 : 0), y, 2.4, 0, Math.PI); g.stroke(); }
    ell(g, 0, -2, 3.4, 3.4, radial(g, 0, -2, 3.6, '#fff0a0', '#ff5a1a'), OUT, 0.8);
  },
  (g) => { // 天魔の鎧：白と黒の半身・片翼ずつ
    wing(g, -11, -6, -1, '#f8f8ff', 'rgba(180,180,220,0.9)', 3);
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(11, -6); g.lineTo(18 + i * 3, -12 - i * 3); g.lineTo(16 + i * 2, -6 - i * 2); g.lineTo(21 + i * 2, -4 - i * 2); g.lineTo(11, -2); g.closePath(); fs(g, '#2a0a18', 0.6); }
    g.save(); P(g, [-15, -11, -7, -14, 0, -9, 0, 15, -11, 15, -11, -3, -13, -2]); g.fillStyle = lg(g, C.silver, -13, -14, 0, 15); g.fill(); g.restore();
    g.save(); P(g, [15, -11, 7, -14, 0, -9, 0, 15, 11, 15, 11, -3, 13, -2]); g.fillStyle = lg(g, C.dark, 0, -14, 13, 15); g.fill(); g.restore();
    P(g, [-15, -11, -7, -14, 0, -9, 7, -14, 15, -11, 13, -2, 11, -3, 11, 15, -11, 15, -11, -3, -13, -2]); g.strokeStyle = OUT; g.lineWidth = 1.2; g.stroke();
    g.strokeStyle = '#ffcf3f'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -9); g.lineTo(0, 15); g.stroke();
    gem(g, 0, -1, 3, '#ff3d6e');
  },
  (g) => { // 星界の神衣：星をまとう長衣
    aura(g, 0, 0, 20, '#7ab0ff', 0.3);
    g.beginPath(); g.moveTo(-8, -14); g.lineTo(8, -14); g.quadraticCurveTo(14, -2, 17, 18); g.quadraticCurveTo(0, 21, -17, 18); g.quadraticCurveTo(-14, -2, -8, -14); g.closePath(); fs(g, lg(g, C.astral, -17, -14, 17, 18));
    g.save(); g.clip(); g.fillStyle = '#ffffff'; for (let i = 0; i < 22; i++) g.fillRect(-15 + ((i * 37) % 30), -12 + ((i * 23) % 30), 0.9, 0.9); g.restore();
    g.strokeStyle = '#9ff8ff'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, 4, 9, 3, -0.3, 0, TAU); g.stroke();
    star(g, 0, -6, 3, '#ffffff'); g.strokeStyle = '#9ab0ff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-8, -14); g.lineTo(0, -6); g.lineTo(8, -14); g.stroke();
  },
  (g) => { // 創世の羽衣：宙をたゆたう天衣と羽
    aura(g, 0, 0, 22, '#fff0a0', 0.45);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 6, -12); g.bezierCurveTo(s * 22, -14, s * 10, 4, s * 22, 16); g.strokeStyle = 'rgba(255,215,0,0.85)'; g.lineWidth = 2.4; g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1; g.stroke(); }
    g.beginPath(); g.moveTo(-7, -13); g.lineTo(7, -13); g.quadraticCurveTo(12, 2, 13, 17); g.lineTo(-13, 17); g.quadraticCurveTo(-12, 2, -7, -13); g.closePath(); fs(g, lg(g, C.holy, -13, -13, 13, 17));
    g.strokeStyle = '#ffd700'; g.lineWidth = 1; for (const y of [2, 10]) { g.beginPath(); g.moveTo(-11, y); g.quadraticCurveTo(0, y + 2, 11, y); g.stroke(); }
    for (const s of [-1, 1]) wing(g, s * 4, -10, s, '#fff4d8', 'rgba(210,170,60,0.9)', 2);
    gem(g, 0, -6, 2.6, '#ffffff');
  },
  (g) => { // 終焉の黒衣：裂けた裾と赤い呪紋
    aura(g, 0, 2, 18, '#ff1f3d', 0.35);
    const hem = [];
    for (let i = 0; i <= 8; i++) hem.push(16 - i * 4, 18 - (i % 2) * 5);
    P(g, [-8, -14, 8, -14, 16, 4].concat(hem, [-16, 4])); fs(g, lg(g, C.void, -16, -14, 16, 18));
    g.beginPath(); g.moveTo(-8, -14); g.lineTo(-11, -19); g.lineTo(-4, -14); g.moveTo(8, -14); g.lineTo(11, -19); g.lineTo(4, -14); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke();
    g.strokeStyle = '#ff1f3d'; g.lineWidth = 0.8; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.moveTo(0, -5); g.lineTo(0, 5); g.moveTo(-5, 0); g.lineTo(5, 0); g.moveTo(-9, 10); g.lineTo(-6, 6); g.moveTo(9, 10); g.lineTo(6, 6); g.stroke();
  },
];

// ---- 腕 ----
function glove(g, m, fingers = true, w = 18) {
  rr(g, -w / 2 - 1, -12, w, 18, 5, lg(g, m, -10, -12, 8, 6), OUT, 1.2);
  if (fingers) for (let i = 0; i < 4; i++) rr(g, -w / 2 - 0.5 + i * (w / 4), -18, w / 4 - 0.4, 8, 2, lg(g, m, 0, -18, 0, -10), OUT, 0.9);
  rr(g, w / 2 - 3, -7, 5, 9, 2.2, lg(g, m, 7, -7, 12, 2), OUT, 0.9);
}
const HANDS = [
  (g) => { // 布の手袋：縫い目と折り返しの袖口
    g.rotate(-0.2); glove(g, C.cloth); g.strokeStyle = '#7a6a50'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-8, 2); g.lineTo(6, 2); g.stroke(); rr(g, -11, 5, 20, 6, 2, '#a89878', OUT, 1); },
  (g) => { // 革の小手：二本の締め革
    g.rotate(-0.2); glove(g, C.leather); rr(g, -12, 4, 22, 11, 2, lg(g, C.leather, 0, 4, 0, 15), OUT, 1.1); g.strokeStyle = '#3a2214'; g.lineWidth = 1.4; for (const y of [7, 11]) { g.beginPath(); g.moveTo(-12, y); g.lineTo(10, y); g.stroke(); } },
  (g) => { // 騎士の籠手：板金と指の関節
    g.rotate(-0.2); glove(g, C.steel);
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(40,50,80,0.6)'; g.fillRect(-9 + i * 4.5, -14, 3.6, 1); }
    rr(g, -13, 4, 24, 11, 2, lg(g, C.steel, 0, 4, 0, 15), OUT, 1.1); g.fillStyle = '#c9a227'; g.fillRect(-13, 4, 24, 2);
  },
  (g) => { // 疾風の籠手：風切り羽と流線
    aura(g, 0, 0, 16, '#5fe38f', 0.3);
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-10, 8 - i * 4); g.quadraticCurveTo(-22 - i * 2, 2 - i * 5, -24 - i, -6 - i * 4); g.quadraticCurveTo(-16, -1 - i * 3, -10, 3 - i * 4); g.closePath(); fs(g, i % 2 ? '#e8fff4' : '#9ff0c8', 0.6); }
    g.rotate(-0.2); glove(g, C.wind); rr(g, -12, 4, 22, 10, 4, lg(g, C.wind, 0, 4, 0, 14), OUT, 1.1);
    g.strokeStyle = '#ffffff'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-10, 9); g.quadraticCurveTo(0, 6, 9, 9); g.stroke(); gem(g, -1, 9, 2, '#5fe38f');
  },
  (g) => { // 雷神の籠手：握り拳から立ち上る稲妻・前腕の銅コイル
    aura(g, 0, -6, 18, '#ffe14d', 0.45);
    g.beginPath(); g.moveTo(2, -10); g.lineTo(-3, -16); g.lineTo(2, -18); g.lineTo(-4, -26); g.lineTo(6, -17); g.lineTo(1, -15); g.lineTo(6, -10); g.closePath(); fs(g, '#fff6a0', 0.8);
    // 握り拳（指の関節を前に）
    rr(g, -10, -10, 20, 13, 5, lg(g, C.thunder, -10, -10, 10, 3), OUT, 1.2);
    for (let i = 0; i < 4; i++) ell(g, -7 + i * 4.6, -9, 2.4, 2, lg(g, C.silver, 0, -11, 0, -7), OUT, 0.7);
    rr(g, -12, -4, 5, 7, 2, lg(g, C.thunder, -12, -4, -7, 3), OUT, 0.9);
    // 前腕：太い腕輪と銅のコイル
    rr(g, -8, 3, 16, 14, 2, lg(g, ['#3a3f5a', '#7a8aa8', '#14162a'], -8, 3, 8, 17), OUT, 1.1);
    for (const y of [5, 8.4, 11.8, 15.2]) { g.beginPath(); g.ellipse(0, y, 9.4, 1.6, 0, 0, TAU); g.strokeStyle = OUT; g.lineWidth = 2; g.stroke(); g.strokeStyle = '#e08a3a'; g.lineWidth = 1.1; g.stroke(); }
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 10, 8); g.lineTo(s * 15, 4); g.lineTo(s * 12, 1); g.lineTo(s * 17, -3); g.strokeStyle = '#fff6a0'; g.lineWidth = 1; g.stroke(); }
  },
  (g) => { // 覇王の籠手：金の装甲と鉤爪
    g.rotate(-0.2);
    for (let i = 0; i < 4; i++) poly(g, [-9 + i * 4.6, -17, -7.4 + i * 4.6, -26, -5.6 + i * 4.6, -17], lg(g, C.silver, 0, -26, 0, -17), OUT, 0.6);
    glove(g, C.gold, true, 19); rr(g, -14, 3, 26, 12, 2, lg(g, C.gold, 0, 3, 0, 15), OUT, 1.1);
    poly(g, [-14, 4, -20, 0, -14, 10], C.gold[0], OUT, 0.8); gem(g, -1, 9, 3, '#d81a3a');
  },
  (g) => { // 星界の籠手：浮遊する二重の環
    aura(g, 0, 0, 18, '#3df5ff', 0.35);
    g.rotate(-0.2); glove(g, C.astral); rr(g, -12, 4, 22, 10, 3, lg(g, C.astral, 0, 4, 0, 14), OUT, 1.1);
    g.fillStyle = '#ffffff'; for (let i = 0; i < 8; i++) g.fillRect(-9 + ((i * 13) % 18), -10 + ((i * 7) % 20), 0.9, 0.9);
    for (const [ry, a] of [[5, 0.3], [4, -0.4]]) { g.strokeStyle = rgba('#9ff8ff', 0.9); g.lineWidth = 1; g.beginPath(); g.ellipse(-1, 9, 16, ry, a, 0, TAU); g.stroke(); }
  },
  (g) => { // 創世の御手：光で形作られた手と光輪
    aura(g, 0, -4, 22, '#fff0a0', 0.55);
    g.strokeStyle = '#ffd700'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, -4, 17, 0, TAU); g.stroke();
    g.globalAlpha = 0.92; g.rotate(-0.1);
    rr(g, -9, -10, 17, 16, 6, 'rgba(255,250,230,0.95)', 'rgba(210,170,60,0.9)', 1);
    for (let i = 0; i < 4; i++) rr(g, -8.6 + i * 4.3, -19, 3.8, 10, 2, 'rgba(255,255,245,0.95)', 'rgba(210,170,60,0.9)', 0.8);
    rr(g, 7, -6, 4.6, 9, 2.2, 'rgba(255,255,245,0.95)', 'rgba(210,170,60,0.9)', 0.8);
    g.globalAlpha = 1; star(g, -0.5, -2, 4, '#ffffff', 4, 0.3);
  },
  (g) => { // 終焉の手甲：悪魔の鉤爪
    aura(g, 0, -2, 18, '#ff1f3d', 0.4);
    g.rotate(-0.2);
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-9 + i * 4.6, -15); g.quadraticCurveTo(-8 + i * 4.6, -24, -4 + i * 4.6, -28); g.quadraticCurveTo(-6 + i * 4.6, -21, -5.4 + i * 4.6, -15); g.closePath(); fs(g, '#e8e0e8', 0.6); }
    glove(g, C.void, true, 19); rr(g, -13, 3, 25, 12, 2, lg(g, C.void, 0, 3, 0, 15), OUT, 1.1);
    for (const x of [-10, -4, 2, 8]) poly(g, [x, 3, x + 1.6, -2, x + 3.2, 3], '#2a0a14', OUT, 0.5);
    g.strokeStyle = '#ff1f3d'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-10, 9); g.lineTo(-4, 6); g.lineTo(2, 11); g.lineTo(9, 7); g.stroke();
  },
];

// ---- 足 ----
function boot(g, m, toe = 15, top = -16) { P(g, [-7, top, 5, top, 5, 3, toe, 6, toe + 1, 13, -7, 13]); fs(g, lg(g, m, -7, top, toe, 13)); }
const FEET = [
  (g) => { // 布の靴：低い布靴と紐
    P(g, [-7, -2, 4, -2, 5, 4, 14, 7, 15, 13, -7, 13]); fs(g, lg(g, C.cloth, -7, -2, 15, 13));
    g.strokeStyle = '#5a4a30'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-1, 0); g.lineTo(3, 5); g.moveTo(3, 0); g.lineTo(-1, 5); g.stroke(); g.fillStyle = '#7a6a50'; g.fillRect(-7, 11, 22, 2);
  },
  (g) => { // 革のブーツ：折り返しの履き口と金具のベルト
    boot(g, C.leather); g.fillStyle = '#3a2214'; g.fillRect(-7, 10.5, 23, 2.5); g.beginPath(); g.moveTo(-7, -16); g.lineTo(5, -16); g.lineTo(6, -12); g.lineTo(-8, -12); g.closePath(); fs(g, lg(g, C.leather, 0, -16, 0, -12), 0.8); for (const y of [-8, -3]) { rr(g, -7, y, 12, 1.8, 0.6, '#3a2214'); rr(g, 2, y - 0.3, 2.4, 2.4, 0.4, '#c0c8d8'); } },
  (g) => { // 騎士の脚甲：膝当てと板金
    boot(g, C.steel, 15, -18); ell(g, -1, -12, 6, 4.4, lg(g, C.steel, -7, -16, 5, -8), OUT, 1);
    g.strokeStyle = 'rgba(40,50,80,0.6)'; g.lineWidth = 0.8; for (const y of [-4, 1, 6]) { g.beginPath(); g.moveTo(-6, y); g.lineTo(5, y); g.stroke(); }
    g.fillStyle = '#c9a227'; g.fillRect(-7, -8, 12, 1.6);
  },
  (g) => { // 疾風のブーツ：踵の羽と風の流線
    aura(g, 0, 0, 16, '#5fe38f', 0.3);
    boot(g, C.wind, 16);
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-7, -10 + i * 4); g.quadraticCurveTo(-16 - i * 2, -14 + i * 3, -19 - i, -6 + i * 4); g.quadraticCurveTo(-13, -8 + i * 4, -7, -6 + i * 4); g.closePath(); fs(g, i % 2 ? '#e8fff4' : '#9ff0c8', 0.5); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-4, 2); g.quadraticCurveTo(6, 4, 14, 9); g.stroke();
  },
  (g) => { // 天馬の靴：大きな白い翼
    boot(g, C.silver, 16);
    wing(g, -6, -8, -1, '#ffffff', 'rgba(150,170,220,0.9)', 4);
    g.fillStyle = '#7ab0ff'; g.fillRect(-7, -16, 12, 2.4); gem(g, -1, -4, 2, '#7ab0ff');
  },
  (g) => { // 覇王の脚甲：金の装甲と爪先
    // 王冠状に広がる履き口・反り返った爪先
    boot(g, C.gold, 17, -16);
    P(g, [-11, -15, -9, -24, -5, -18, -1, -27, 3, -18, 7, -24, 9, -15]); fs(g, lg(g, C.gold, 0, -27, 0, -15), 1);
    for (const x of [-9, -1, 7]) ell(g, x, -23 + (x === -1 ? -3 : 0), 1.2, 1.2, '#d81a3a', OUT, 0.4);
    g.beginPath(); g.moveTo(14, 6); g.quadraticCurveTo(22, 8, 21, 1); g.quadraticCurveTo(19, 6, 15, 4); g.closePath(); fs(g, lg(g, C.silver, 14, 0, 22, 8), 0.8);
    ell(g, -1, -8, 6.4, 4.6, lg(g, C.gold, -7, -12, 5, -4), OUT, 1); gem(g, -1, -8, 2.4, '#d81a3a');
    g.fillStyle = '#8a0a2a'; g.fillRect(-7, 2, 12, 2.4);
  },
  (g) => { // 星界の靴：星屑の尾を引く
    aura(g, -6, 4, 16, '#3df5ff', 0.3);
    for (let i = 0; i < 6; i++) star(g, -10 - i * 3, 8 - i * 2.4, 2 - i * 0.25, rgba('#9ff8ff', 1 - i * 0.14), 4, 0.3);
    boot(g, C.astral, 16);
    g.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) g.fillRect(-5 + ((i * 11) % 18), -13 + ((i * 7) % 22), 0.9, 0.9);
    g.strokeStyle = '#9ff8ff'; g.lineWidth = 1; g.beginPath(); g.ellipse(-1, -14, 8, 2.4, 0, 0, TAU); g.stroke();
  },
  (g) => { // 創世の翼靴：宙に浮く脚甲・前後二対の翼・足元の光輪
    aura(g, 0, 0, 22, '#fff0a0', 0.5);
    g.strokeStyle = '#ffd700'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(3, 18, 14, 3.6, 0, 0, TAU); g.stroke();
    wing(g, -6, -10, -1, '#fff4d8', 'rgba(210,170,60,0.9)', 4);
    wing(g, 6, -10, 1, '#fff4d8', 'rgba(210,170,60,0.9)', 3);
    // サンダル状の脚甲：帯と隙間
    P(g, [-6, -18, 5, -18, 6, 2, 15, 6, 16, 11, -6, 11]); fs(g, lg(g, C.holy, -6, -18, 16, 11));
    g.fillStyle = 'rgba(120,90,30,0.35)'; for (const y of [-12, -6, 0]) g.fillRect(-5, y + 2, 10, 2.2);
    g.fillStyle = '#ffd700'; for (const y of [-12, -6, 0]) g.fillRect(-6, y, 12, 2);
    gem(g, -0.5, -16, 2.4, '#ffffff'); star(g, 10, 8, 2.4, '#ffffff');
  },
  (g) => { // 終焉の足音：虚無の足跡を残す黒い靴
    aura(g, 0, 4, 18, '#ff1f3d', 0.35);
    for (let i = 0; i < 3; i++) { g.globalAlpha = 0.5 - i * 0.14; ell(g, -12 - i * 6, 14 - i * 3, 4, 1.6, '#ff1f3d'); }
    g.globalAlpha = 1;
    boot(g, C.void, 16);
    for (const y of [-12, -6, 0]) poly(g, [5, y, 10, y + 2, 5, y + 4], '#2a0a14', OUT, 0.5);
    g.strokeStyle = '#ff1f3d'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-4, -12); g.lineTo(0, -6); g.lineTo(-3, 0); g.lineTo(2, 6); g.stroke();
  },
];

// ---- 装飾 ----
function ringBand(g, m, ry = 9) { g.strokeStyle = OUT; g.lineWidth = 6.4; g.beginPath(); g.ellipse(0, 5, 11, ry, 0, 0, TAU); g.stroke(); g.strokeStyle = lg(g, m, -11, -4, 11, 14); g.lineWidth = 4.2; g.stroke(); }
const ACC = [
  (g) => { // 銅の指輪：飾りのない銅の輪
    ringBand(g, ['#c0783a', '#f0b880', '#6a3a12']); g.strokeStyle = 'rgba(60,30,10,0.5)'; g.lineWidth = 0.6; g.beginPath(); g.ellipse(0, 5, 11, 9, 0, 3.6, 5.8); g.stroke(); },
  (g) => { // 銀の指輪：小さな青い宝石の台座
    ringBand(g, C.silver); ell(g, 0, -5, 4, 3, '#c8d0e0', OUT, 0.9); gem(g, 0, -6, 2.6, '#7ab8ff'); },
  (g) => { // 魔石の首飾り
    g.strokeStyle = '#c8c0a0'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, -8, 14, 0.3, Math.PI - 0.3); g.stroke();
    for (let i = 0; i < 9; i++) { const a = 0.35 + i * (Math.PI - 0.7) / 8; ell(g, Math.cos(a) * 14, -8 + Math.sin(a) * 14, 1, 1, '#d8d0b0'); }
    P(g, [0, 2, 6, 8, 0, 18, -6, 8]); fs(g, radial(g, 0, 8, 9, '#ffffff', '#b47cff'), 1);
    g.strokeStyle = '#e8d8ff'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, 2); g.lineTo(0, 18); g.moveTo(-6, 8); g.lineTo(6, 8); g.stroke();
  },
  (g) => { // 星の護符
    aura(g, 0, 0, 16, '#fff0a0', 0.35);
    g.strokeStyle = '#c8a050'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -18); g.lineTo(0, -12); g.stroke();
    ell(g, 0, 2, 13, 13, lg(g, C.gold, -13, -11, 13, 15), OUT, 1.2); ell(g, 0, 2, 10, 10, '#1a2a5a', OUT, 0.6);
    star(g, 0, 2, 8, '#ffd34f', 5, 0.42); star(g, 0, 2, 3.4, '#ffffff', 5, 0.42);
  },
  (g) => { // 竜の宝珠：竜の爪が掴む宝珠
    aura(g, 0, -2, 18, '#ff6b3d', 0.45);
    ell(g, 0, -2, 11, 11, radial(g, 0, -2, 12, '#fff0a0', '#ff5a1a'), OUT, 1.2);
    g.strokeStyle = 'rgba(80,10,0,0.75)'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, -2, 2.2, 7, 0, 0, TAU); g.stroke();
    for (const a of [0.5, 1.6, 2.6]) { g.beginPath(); g.moveTo(Math.cos(a) * 6, 6 + Math.sin(a) * 2); g.quadraticCurveTo(Math.cos(a) * 15, 8, Math.cos(a) * 12, -2); g.strokeStyle = OUT; g.lineWidth = 3.2; g.stroke(); g.strokeStyle = C.gold[0]; g.lineWidth = 1.8; g.stroke(); }
    rr(g, -6, 8, 12, 6, 2, lg(g, C.gold, 0, 8, 0, 14), OUT, 1);
  },
  (g) => { // 熾天の指輪：六枚の小翼
    aura(g, 0, 0, 18, '#ff8a9a', 0.35);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(s * 7, -4 + i * 3); g.quadraticCurveTo(s * (16 + i * 2), -10 + i * 4, s * (18 + i), -2 + i * 5); g.quadraticCurveTo(s * 12, -2 + i * 3, s * 7, 0 + i * 3); g.closePath(); fs(g, i % 2 ? '#ffe8ec' : '#ffffff', 0.5); }
    ringBand(g, C.gold, 8); P(g, [0, -14, 6, -6, 0, 0, -6, -6]); fs(g, radial(g, 0, -7, 8, '#ffffff', '#ff3d6e'), 1);
  },
  (g) => { // 星界の宝玉：銀河を閉じ込めた球
    aura(g, 0, 0, 20, '#3df5ff', 0.45);
    ell(g, 0, 0, 12, 12, radial(g, 0, 0, 13, '#c8f8ff', '#1a2a8a'), OUT, 1.2);
    g.save(); g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.clip(); g.translate(0, 0); g.scale(1, 0.5);
    for (let k = 0; k < 2; k++) { g.beginPath(); for (let t = 0; t < 10; t += 0.3) { const r = t, a = t * 0.8 + k * Math.PI; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1; g.stroke(); }
    g.restore();
    g.strokeStyle = '#9ff8ff'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, 0, 17, 5, -0.4, 0, TAU); g.stroke();
  },
  (g) => { // 創世の聖印：六芒の聖紋
    aura(g, 0, 0, 20, '#fff0a0', 0.5);
    g.strokeStyle = '#ffd700'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.stroke();
    g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6 * 2 - Math.PI / 2; g.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); } g.stroke();
    g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6 * 2 + Math.PI / 2; g.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); } g.stroke();
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; star(g, Math.cos(a) * 17, Math.sin(a) * 17, 1.4, '#ffd700', 4, 0.3); }
    ell(g, 0, 0, 4, 4, radial(g, 0, 0, 5, '#ffffff', '#ffe14d'), OUT, 0.9);
  },
  (g) => { // 終焉の欠片
    aura(g, 0, 0, 20, '#ff1f3d', 0.55);
    P(g, [-2, -17, 8, -6, 4, 4, 9, 15, -4, 10, -9, -2]); fs(g, radial(g, 0, -2, 16, '#ff8a9a', '#3a0010'), 1.2);
    g.strokeStyle = '#ff1f3d'; g.lineWidth = 1; g.beginPath(); g.moveTo(-2, -13); g.lineTo(2, -2); g.lineTo(-2, 6); g.stroke();
    for (const [x, y] of [[13, -10], [-13, 8], [10, 12]]) poly(g, [x, y - 2.4, x + 1.6, y, x, y + 2.4, x - 1.6, y], '#3a0010', '#ff1f3d', 0.6);
  },
];
const ARMOR = { head: HEAD, body: BODY, hands: HANDS, feet: FEET, acc: ACC };

// ------------------------------------------------------------
// 武器アイコン：描いてから不透明部分を検出し、枠いっぱいに収める
// ------------------------------------------------------------
const ICON_ROT = { sword: 0.78, greatsword: 0.78, dagger: 0.7, spear: 0.78, bow: 0.55, staff: 0.72, tome: 0, scythe: 0.45, circle: 0, axe: 0.6, hammer: 0.6, fist: 0 };
let work = null;
function weaponCanvas(id) {
  const f = weaponDrawer(id);
  if (!f) return null;
  const S = 360, k = 4;
  if (!work) { work = document.createElement('canvas'); work.width = S; work.height = S; }
  const g = work.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S);
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.translate(S / 2, S / 2); g.scale(k, k); g.rotate(ICON_ROT[weaponKindOf(id)] || 0);
  g.translate(0, 18);
  f(g);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const d = g.getImageData(0, 0, S, S).data;
  let x0 = S, y0 = S, x1 = -1, y1 = -1;
  for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) if (d[(y * S + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  return { c: work, x: x0, y: y0, w: x1 - x0 + 2, h: y1 - y0 + 2 };
}

const urlCache = new Map();
/**
 * @param base   EQUIP_BASES の要素
 * @param size   画像サイズ（px）
 * @param stage  強化段階による発光（0..2）
 */
export function equipArtURL(base, size = 64, stage = 0) {
  const k = base.id + '_' + size + '_' + stage;
  if (urlCache.has(k)) return urlCache.get(k);
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const t = tierOf(base.rarity), R = RARITIES[t];
  // 背景の光（レアリティ）
  const gr = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size * 0.52);
  gr.addColorStop(0, rgba(R.color, 0.3 + stage * 0.15)); gr.addColorStop(1, rgba(R.color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  if (t >= 4 || stage >= 2) {
    g.save(); g.translate(size / 2, size / 2);
    const n = t >= 6 ? 12 : 8;
    for (let i = 0; i < n; i++) { g.rotate(TAU / n); g.fillStyle = rgba(R.glow, 0.12 + stage * 0.05); g.beginPath(); g.moveTo(0, 0); g.lineTo(-size * 0.04, -size * 0.5); g.lineTo(size * 0.04, -size * 0.5); g.closePath(); g.fill(); }
    g.restore();
  }
  if (base.slot === 'weapon') {
    const w = weaponCanvas(base.id);
    if (w) {
      const fit = size * 0.9 / Math.max(w.w, w.h);
      const dw = w.w * fit, dh = w.h * fit;
      g.drawImage(w.c, w.x, w.y, w.w, w.h, (size - dw) / 2, (size - dh) / 2, dw, dh);
    }
  } else {
    const s = size / 48;
    g.save(); g.scale(s, s); g.translate(24, 25);
    const f = (ARMOR[base.slot] || ACC)[t] || ACC[0];
    f(g);
    g.restore();
  }
  if (stage >= 1) { g.strokeStyle = rgba(R.glow, 0.45 * stage); g.lineWidth = size / 40; g.beginPath(); g.arc(size / 2, size / 2, size * 0.45, 0, TAU); g.stroke(); }
  const url = c.toDataURL();
  urlCache.set(k, url);
  return url;
}
