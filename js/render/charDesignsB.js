// =============================================================
// キャラクター個別デザイン（SR・SSR）
//   SR ：アリア・ゲイル・ノクス・リン・メル・カイト（相棒や小道具、属性の粒子）
//   SSR：ルシア・ヴァルド・シルフィ・イグニス・グラキエス（翼・王冠・大きな象徴物）
// =============================================================
import {
  OUT, TAU, shade, rgba, lin, rad, fo, smooth, pl, lock, band, ell, glow, sparkle, star, gem,
  skirt, cape, pauldron, featherWing, halo,
  body, clipBody, belt, ribbon, hairGrad, cap, locks, shine, wv, longHair, headClip,
  snowflake, bolt, flame, crown, gear,
} from './charKit.js';

const GOLD = '#ffd34f';

// ------------------------------------------------------------
// SR アリア：星詠みの巫女。羽衣・長い髪の星飾り・袴・周回する小さな星
// ------------------------------------------------------------
const ARIA_NAVY = '#1e2a5a', ARIA_GOLD = '#ffe28a';
const aria = {
  body: { hr: 9.4, torso: 13, leg: 14, sh: 5.8, wa: 4, hip: 4.8, aw: 2.6, lw: 3 },
  face: {
    shape: 'oval', eyes: 'calm', mouth: 'smile', brow: 'soft',
    marks(g, c) { star(g, 0.86, 0.5, 0.09, ARIA_GOLD, 4, 0.4); },
  },
  stance: 'prayer', motion: 'book', weapon: 'w_tome_3',
  hero: { fh: [0.62, 0.06], bh: [-0.5, -0.1], ff: [0.14, 0], bf: [-0.14, 0], tilt: -0.06 },
  legs: { col: ARIA_NAVY, boot: '#f4f0ff', bootH: 0.18 },
  arms: { col: '#f4f0ff', bell: 3.0, bellTrim: ARIA_GOLD, puff: 1.05 },
  back(g, c) { // 背中で輪を描く羽衣
    const w = wv(c, 3), y = -c.T + 2, s = c.sway || 0;
    ribbon(g, [c.S * 0.6, y + 2, c.S * 0.2, y - 8, -c.S * 1.4, y - 11 + s, -c.S * 2.6 + w, y - 3, -c.S * 2.4 + w * 1.3, y + 10, -c.S * 1.8 + w * 1.6, y + 22 + s], 1.8, 1.2, rgba('#c8d4ff', 0.85), 0.8);
    glow(g, 0, -c.T * 0.6, 26, '#9fb0ff', 0.2);
  },
  hairBack(g, c) {
    longHair(g, c, c.col.hair, { len: c.toHip + 1.2, w: 1.15, tips: 4, wind: 0.6 });
    for (const [x, y] of [[-1.05, 1.4], [-0.6, 2.6], [-1.2, 3.3]]) star(g, x + wv(c, 0.4), y, 0.2, ARIA_GOLD, 5, 0.45);
  },
  torso(g, c) {
    const o = { chest: 0.4 };
    body(g, c, '#f4f0ff', o);
    clipBody(g, c, () => { // 重ね襟
      pl(g, [-c.S * 0.3, -c.T - 1, 2.6, -c.T * 0.4, 0.4, -c.T * 0.4]); fo(g, ARIA_NAVY, 0.6);
      pl(g, [c.S * 0.9, -c.T - 1, 1.2, -c.T * 0.4, 2.6, -c.T * 0.4]); fo(g, '#e8e4f8', 0.6);
      g.strokeStyle = ARIA_GOLD; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-c.S * 0.3, -c.T - 1); g.lineTo(2.4, -c.T * 0.42); g.stroke();
    }, o);
    belt(g, c, -c.T * 0.42, ARIA_GOLD, 2.8, null, 1.02);
    const w = wv(c, 3);
    ribbon(g, [-c.W, -c.T * 0.35, -c.W - 2 + w * 0.4, -c.T * 0.1, -c.W - 3 + w, 4], 1.6, 1.0, ARIA_GOLD, 0.8);
  },
  lowerFront(g, c) { // 袴
    const top = -c.T * 0.38, len = c.T * 0.38 + c.leg * 0.88;
    skirt(g, c, { top, len, w0: c.W, flare: c.H + 3.4, col: ARIA_NAVY, folds: 4, curve: 0.8 });
    for (const [x, y] of [[-2.5, 0.45], [2.6, 0.62], [0, 0.8], [-1, 0.3]]) star(g, x, top + len * y, 0.7, rgba(ARIA_GOLD, 0.85), 4, 0.4);
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.4, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.06, 0.3, 0.8, -0.18, 0.28, -0.5, 0.18, -0.52, -0.25, -0.2, -0.6, 0.0, -0.74, 0.4]);
    locks(g, c, c.col.hair, [[0.85, -0.3, 1.12, 0.4, 1.0, 1.1, 0.34], [-0.72, -0.2, -0.98, 0.5, -0.86, 1.15, 0.32]]);
    shine(g, c);
    star(g, -0.55, -0.72, 0.2, ARIA_GOLD, 5, 0.45, 0.3);
    star(g, 0.98, -0.3, 0.14, ARIA_GOLD, 4, 0.4);
  },
  headwear(g, c) { halo(g, -0.05, -1.28, 0.72, 0.18, ARIA_GOLD, 0.1); },
  front(g, c) { // 周回する三つの星
    for (let i = 0; i < 3; i++) {
      const a = c.f * 0.7 + i * TAU / 3, x = Math.cos(a) * (c.S + 9), y = -c.T * 0.55 + Math.sin(a) * 4;
      if (Math.sin(a) < -0.2) continue;
      glow(g, x, y, 4, '#c8d4ff', 0.6); star(g, x, y, 1.6, '#ffffff', 4, 0.35, a);
    }
  },
  box: [106, 98, 84],
};

// ------------------------------------------------------------
// SR ゲイル：翠竜騎士。竜の頭を象った兜・鱗の鎧・肩の後ろを飛ぶ小さな飛竜
// ------------------------------------------------------------
const GALE_G = '#3a6b4f', GALE_GOLD = '#d4c27a';
const gale = {
  body: { hr: 9, torso: 14.5, leg: 15.5, sh: 7.4, wa: 4.8, hip: 5.4, aw: 3.4, lw: 3.8, k: 1.05 },
  face: { shape: 'sharp', eyes: 'sharp', mouth: 'flat', brow: 'angry', ey: 0.34 },
  stance: 'lance', motion: 'thrust', weapon: 'w_spear_3', wScale: 1.05,
  hero: { fh: [0.4, -0.1], wa: 0.25, bh: 'grip:12', ff: [0.38, 0], bf: [-0.36, 0], lean: 0.02 },
  legs: { col: '#2a4a3a', knee: GALE_G, boot: GALE_G, bootH: 0.6, shoe: 'sabaton' },
  arms: { col: '#2a4a3a', gaunt: GALE_G, gauntFrom: 0.45 },
  armF: { col: '#2a4a3a', gaunt: GALE_G, gauntFrom: 0.45, hook(g, c, p) { pauldron(g, p[0] + 0.3, p[1] - 0.5, 4.4, GALE_G, { trim: GALE_GOLD, spikes: 2, spikeCol: GALE_GOLD }); } },
  back(g, c) {
    cape(g, c, { len: c.T + c.leg * 0.5, w: c.S * 1.3, col: '#1f4a33', flow: 9, dy: 0, tatter: 4, trim: GALE_GOLD });
    // 飛竜（肩の後ろ）
    const b = Math.sin(c.f * 1.3) * 1.5, x = -c.S - 9, y = -c.T - 10 + b, fl = Math.sin(c.f * 2.1);
    g.save(); g.translate(x, y);
    for (const s of [-1, 1]) { g.save(); g.scale(1, 1); pl(g, [0, -1, -4 * s - 2, -7 - fl * 3, -7 * s - 1, -4 - fl * 2, -6 * s, -1, -2 * s, 1]); fo(g, lin(g, '#7af0a8', 0, -7, 0, 1), 0.8); g.restore(); }
    ribbon(g, [-3, 1, -6, 3, -9, 2, -11, -1], 2, 0.6, '#3ab870', 0.8);
    ell(g, 0, 0, 3.4, 2.4, lin(g, '#5fe38f', 0, -2, 0, 2), 0.9);
    smooth(g, [2, -1.4, 5.5, -2.6, 7.2, -1.2, 5.8, 0.2, 2.6, 0.8]); fo(g, '#5fe38f', 0.9);
    ell(g, 5.4, -1.6, 0.45, 0.45, '#1a3a2a');
    pl(g, [3.2, -2.2, 2.4, -4.4, 4.2, -2.6]); fo(g, GALE_GOLD, 0.6);
    g.restore();
  },
  hairBack(g, c) { locks(g, c, c.col.hair, [[-0.7, 0.2, -1.2, 0.6, -1.3 + wv(c, 0.4), 1.1, 0.5], [-0.4, 0.4, -0.8, 0.8, -0.8, 1.2, 0.4]]); },
  torso(g, c) {
    const o = { chest: 0.9 };
    body(g, c, GALE_G, o);
    clipBody(g, c, () => { // 鱗
      for (let y = -c.T + 3; y < 1; y += 2) for (let x = -c.S; x < c.S + 2; x += 2.4) {
        const ox = (Math.round((y + c.T) / 2) % 2) * 1.2;
        g.beginPath(); g.arc(x + ox, y, 1.2, 0, Math.PI); g.strokeStyle = rgba('#1a3a2a', 0.55); g.lineWidth = 0.4; g.stroke();
      }
      pl(g, [-c.S, -c.T - 1, c.S + 1, -c.T - 1, c.S * 0.9, -c.T + 5, 0.6, -c.T + 7.5, -c.S * 0.9, -c.T + 5]); fo(g, lin(g, '#4a8a62', 0, -c.T, 0, -c.T + 7), 0.8);
    }, o);
    g.strokeStyle = GALE_GOLD; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-c.S * 0.9, -c.T + 5); g.lineTo(0.6, -c.T + 7.5); g.lineTo(c.S * 0.9, -c.T + 5); g.stroke();
    belt(g, c, -c.T * 0.24, '#2a3a2a', 2, GALE_GOLD);
  },
  lowerFront(g, c) {
    skirt(g, c, { top: -c.T * 0.2, len: c.T * 0.2 + c.leg * 0.36, w0: c.W, flare: c.H + 2.4, col: GALE_G, jag: 4, jagD: 2, folds: 2 });
  },
  headwear(g, c) { // 竜の兜
    const u = c.u;
    smooth(g, [-1.15, 0.55, -1.2, -0.4, -0.75, -1.05, 0.1, -1.2, 0.85, -0.95, 1.2, -0.45, 1.25, -0.05, 0.9, -0.12, 0.1, -0.2, -0.5, 0.0, -0.65, 0.6]);
    fo(g, lin(g, GALE_G, -1, -1.2, 1, 0.4, 0.35, -0.35), 1.2 * u);
    // 竜の上顎（目庇）
    pl(g, [0.15, -0.55, 1.05, -0.62, 1.6, -0.28, 1.5, -0.12, 1.15, -0.2, 0.95, -0.02, 0.2, -0.08]); fo(g, lin(g, '#4a8a62', 0.2, -0.6, 1.6, -0.1), 1 * u);
    for (const x of [1.2, 1.38]) { pl(g, [x, -0.18, x + 0.06, -0.02, x + 0.12, -0.17]); fo(g, '#ffffff', 0.5 * u); }
    ell(g, 0.85, -0.45, 0.1, 0.06, '#ffe14d', 0.5 * u);
    // 後ろへ伸びる角と鰭
    for (const [y, L] of [[-0.85, 1.0], [-0.5, 0.8]]) { g.beginPath(); lock(g, -0.3, y, -1.0, y - 0.35, -0.3 - L * 1.4, y - 0.6, 0.34); fo(g, lin(g, GALE_GOLD, -1.5, y, 0, y), 0.9 * u); }
    pl(g, [-0.9, -0.95, -1.6, -1.6, -1.25, -0.6]); fo(g, '#7af0a8', 0.8 * u);
    // 頬当て
    pl(g, [-0.62, 0.0, -0.2, 0.05, -0.12, 0.7, -0.5, 0.9, -0.7, 0.5]); fo(g, lin(g, GALE_G, -0.6, 0, -0.2, 0.8), 1 * u);
  },
  box: [118, 104, 90],
};

// ------------------------------------------------------------
// SR ノクス：魔剣の継承者。片目を隠す前髪・魔に侵された右腕・鎖の巻かれたコート
// ------------------------------------------------------------
const NOX_P = '#b06bff', NOX_COAT = '#1a1424';
const nox = {
  body: { hr: 9.2, torso: 14, leg: 16, sh: 6.8, wa: 4.4, hip: 5, aw: 3.1, lw: 3.5, k: 1.04 },
  face: { shape: 'sharp', eyes: 'sharp', mouth: 'frown', brow: 'angry', hideNear: true },
  stance: 'ready', motion: 'swing', weapon: 'sword_nox', wScale: 1.08,
  hero: { fh: [0.3, 0.6], wa: 2.7, bh: [-0.2, 0.86], ff: [0.3, 0], bf: [-0.3, 0], lean: 0.04, tilt: 0.08 },
  legs: { col: '#14101c', boot: '#2a1a2a', bootH: 0.55, cuff: '#3a1a4a' },
  arms: { col: NOX_COAT, cuff: NOX_P },
  armF: { // 魔に侵された腕
    kind: 'void', vein: NOX_P, hand: 'claw', handCol: '#2a1440',
    hook(g, c, p) {
      glow(g, p[2], p[3], 5, NOX_P, 0.45);
      for (const t of [0.3, 0.55, 0.8]) { const x = p[2] + (p[4] - p[2]) * t, y = p[3] + (p[5] - p[3]) * t; pl(g, [x - 0.8, y, x - 0.2, y - 2.2, x + 0.6, y]); fo(g, '#3a1a5a', 0.6); }
      band(g, [p[0], p[1], p[0] + (p[2] - p[0]) * 0.4, p[1] + (p[3] - p[1]) * 0.4], c.I.aw * 1.4, NOX_COAT, 1);
      g.strokeStyle = '#9aa0b0'; g.lineWidth = 0.7; for (const t of [0.1, 0.25]) { const x = p[0] + (p[2] - p[0]) * t * 2, y = p[1] + (p[3] - p[1]) * t * 2; g.beginPath(); g.ellipse(x, y, c.I.aw * 0.8, 0.6, Math.atan2(p[3] - p[1], p[2] - p[0]) + Math.PI / 2, 0, TAU); g.stroke(); }
    },
  },
  back(g, c) {
    glow(g, c.fs[0], c.fs[1], 18, NOX_P, 0.25);
    for (let i = 0; i < 3; i++) { const t = (c.f * 0.3 + i * 0.33) % 1; g.beginPath(); lock(g, -6 + i * 6, -c.T * 0.3 - t * 20, -7 + i * 6, -c.T * 0.3 - t * 20 - 3, -5 + i * 6, -c.T * 0.3 - t * 20 - 6, 2); fo(g, rgba(NOX_P, 0.5 * (1 - t)), 0); }
  },
  hairBack(g, c) { locks(g, c, c.col.hair, [[-0.6, -0.5, -1.3, -0.3, -1.45 + wv(c, 0.5), 0.3, 0.55], [-0.8, 0.0, -1.25, 0.5, -1.2 + wv(c, 0.5), 0.95, 0.45], [-0.5, 0.4, -0.75, 0.9, -0.6, 1.2, 0.35]]); },
  lowerBack(g, c) { skirt(g, c, { top: -c.T * 0.3, len: c.T * 0.3 + c.leg * 0.8, w0: c.W, flare: c.H + 4.4, col: NOX_COAT, jag: 2, jagD: 3, trail: 4, folds: 2 }); },
  torso(g, c) {
    const o = { chest: 0.6 };
    body(g, c, NOX_COAT, o);
    clipBody(g, c, () => {
      pl(g, [0.2, -c.T - 1, 3.2, -c.T - 1, 2.4, 1, 0.8, 1]); fo(g, '#2a2236', 0.7);
      for (let y = -c.T + 3; y < -2; y += 3) { ell(g, 2.6, y, 0.45, 0.45, NOX_P, 0.4); }
      // 胴に巻き付く鎖
      for (let i = 0; i < 9; i++) { const t = i / 8, x = -c.S + (c.W + 2 + c.S) * t, y = -c.T * 0.62 + t * c.T * 0.3; ell(g, x, y, 1.0, 0.6, '#9aa0b0', 0.55, 0.4 + (i % 2) * 1.2); }
    }, o);
    belt(g, c, -c.T * 0.25, '#0a0810', 2, NOX_P);
    // 高い襟（内側は紫）
    pl(g, [-c.S * 0.8, -c.T + 0.8, -c.S * 0.9, -c.T - 4.8, -0.4, -c.T - 2.6, c.S * 0.7, -c.T - 4.4, c.S * 0.62, -c.T + 0.8]);
    fo(g, lin(g, '#3a1a4a', 0, -c.T - 5, 0, -c.T + 1), 1);
    g.strokeStyle = NOX_P; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-c.S * 0.9, -c.T - 4.6); g.lineTo(-0.4, -c.T - 2.4); g.lineTo(c.S * 0.7, -c.T - 4.2); g.stroke();
  },
  lowerFront(g, c) {
    const w = wv(c, 2);
    pl(g, [c.W * 0.3, -c.T * 0.25, c.W + 0.8, -c.T * 0.25, c.H + 2 + w, c.leg * 0.58, c.W * 0.5 + w, c.leg * 0.64]);
    fo(g, lin(g, NOX_COAT, 0, 0, 0, c.leg * 0.6), 1);
  },
  hairFront(g, c) {
    const hc = c.col.hair;
    cap(g, c, hc, [-1.06, 0.3, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.06, 0.1, 0.75, -0.25, 0.4, -0.3, 0.1, -0.25, -0.4, 0.0, -0.74, 0.3]);
    // 手前の目を覆う長い前髪
    locks(g, c, hc, [[0.2, -0.7, -0.25, 0.0, -0.2, 0.68, 0.62], [0.5, -0.6, 0.15, 0.0, 0.18, 0.5, 0.32], [0.85, -0.5, 1.1, 0.0, 1.0, 0.45, 0.3]]);
    g.strokeStyle = rgba(NOX_P, 0.4); g.lineWidth = 0.06; g.beginPath(); g.moveTo(0.1, -0.5); g.quadraticCurveTo(-0.2, 0.0, -0.15, 0.55); g.stroke();
    shine(g, c, -0.65, 0.6);
  },
  fx(g, c) { for (let i = 0; i < 3; i++) { const t = (c.f * 0.33 + i * 0.3) % 1; g.fillStyle = rgba(NOX_P, 0.8 * (1 - t)); g.fillRect(-10 + i * 9, -8 - t * 32, 1.2, 1.2); } },
  box: [110, 100, 88],
};

// ------------------------------------------------------------
// SR リン：時詠みの術師。小柄・白いおかっぱ・背負った巨大な時計の輪・砂時計の髪留め
// ------------------------------------------------------------
const RIN_Y = '#ffe14d', RIN_N = '#3a3a6b';
const rin = {
  body: { hr: 11.4, torso: 8.5, leg: 8.5, sh: 4.6, wa: 3.8, hip: 4.4, aw: 2.4, lw: 2.8, k: 0.95, arm: 8.6, neck: 0.4 },
  face: { shape: 'child', eyes: 'calm', mouth: 'flat', brow: 'soft', ey: 0.32, eh: 0.36 },
  stance: 'conductor', motion: 'circle', weapon: 'circle_rin', wScale: 1.0,
  hero: { fh: [0.75, -0.1], bh: [-0.45, 0.2], ff: [0.16, 0], bf: [-0.16, 0] },
  legs: { col: RIN_N, boot: '#25254a', bootH: 0.35, cuff: RIN_Y },
  arms: { col: RIN_N, bell: 2.0, bellTrim: RIN_Y, puff: 1.1 },
  back(g, c) { // 巨大な時計の輪
    const x = -2, y = -c.T * 0.7, R = c.T * 1.25 + 6, rot = c.f * 0.15;
    glow(g, x, y, R * 1.1, RIN_Y, 0.12);
    g.beginPath(); g.arc(x, y, R, 0, TAU); g.arc(x, y, R - 2.6, 0, TAU, true);
    fo(g, lin(g, '#c8a040', x - R, y - R, x + R, y + R, 0.4, -0.3), 1);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12, r0 = R - 3.6, r1 = R - (i % 3 ? 5 : 6.8); g.strokeStyle = i % 3 ? rgba('#3a3a6b', 0.8) : RIN_Y; g.lineWidth = i % 3 ? 0.6 : 1.2; g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke(); }
    band(g, [x, y, x + Math.cos(rot - 1.2) * (R - 7), y + Math.sin(rot - 1.2) * (R - 7)], 0.9, RIN_Y, 0.6);
    band(g, [x, y, x + Math.cos(rot * 0.08 + 2.2) * (R - 11), y + Math.sin(rot * 0.08 + 2.2) * (R - 11)], 1.4, '#c8a040', 0.6);
    bolt(g, [x + R * 0.7, y - R * 0.7, x + R * 0.82, y - R * 0.5, x + R * 0.68, y - R * 0.44, x + R * 0.8, y - R * 0.26], RIN_Y, 0.5);
  },
  hairBack(g, c) { smooth(g, [-1.1, 0.95, -1.2, 0.0, -0.9, -0.85, 0.0, -1.15, 0.9, -0.85, 1.15, 0.0, 1.0, 0.95, 0.2, 0.85, -0.5, 0.95]); fo(g, hairGrad(g, c.col.hair), 1.2 * c.u); },
  torso(g, c) {
    const o = { chest: 0.2, ww: 1.1 };
    body(g, c, RIN_N, o);
    clipBody(g, c, () => { band(g, [1.2, -c.T, 1.2, 0], 0.8, RIN_Y, 0.5); for (const y of [-c.T * 0.7, -c.T * 0.45, -c.T * 0.2]) ell(g, 2.4, y, 0.5, 0.5, RIN_Y, 0.4); }, o);
    // 大きな襟とネクタイ
    for (const s of [-1, 1]) { pl(g, [0.6, -c.T - 0.4, 0.6 + s * c.S * 1.1, -c.T, 0.6 + s * c.S * 0.7, -c.T + 3, 0.6, -c.T + 1.4]); fo(g, '#f5f5ff', 0.8); }
    pl(g, [0.2, -c.T + 0.6, 1.0, -c.T + 0.6, 1.4, -c.T + 4, 0.6, -c.T + 4.8, -0.2, -c.T + 4]); fo(g, RIN_Y, 0.6);
  },
  lowerFront(g, c) { skirt(g, c, { top: -c.T * 0.25, len: c.T * 0.25 + c.leg * 0.42, w0: c.W * 1.1, flare: c.H + 2.6, col: RIN_N, hem: RIN_Y, hemW: 0.8, folds: 3 }); },
  hairFront(g, c) {
    const hc = c.col.hair;
    smooth(g, [-1.0, 0.3, -1.08, -0.5, -0.5, -1.08, 0.3, -1.12, 0.95, -0.7, 1.12, 0.0, 1.0, 0.5, 0.86, -0.06, 0.5, 0.0, 0.2, -0.08, -0.1, 0.0, -0.4, -0.05, -0.7, 0.1]);
    fo(g, hairGrad(g, hc), 1.2 * c.u);
    locks(g, c, hc, [[0.92, -0.1, 1.12, 0.5, 0.96, 0.98, 0.36], [-0.82, -0.1, -1.0, 0.5, -0.86, 0.95, 0.36]]);
    shine(g, c, -0.65, 0.66);
    // 稲妻形のアホ毛
    g.lineJoin = 'miter'; pl(g, [0.0, -1.08, 0.25, -1.45, 0.05, -1.45, 0.3, -1.85, -0.15, -1.4, 0.05, -1.4, -0.12, -1.08]); fo(g, hairGrad(g, hc), 0.8 * c.u); g.lineJoin = 'round';
    // 砂時計の髪留め
    g.save(); g.translate(0.92, -0.5); g.rotate(0.3);
    pl(g, [-0.16, -0.28, 0.16, -0.28, 0.03, 0, 0.16, 0.28, -0.16, 0.28, -0.03, 0]); fo(g, '#ffffff', 0.7 * c.u);
    pl(g, [-0.08, 0.2, 0.08, 0.2, 0, 0.06]); fo(g, RIN_Y, 0);
    band(g, [-0.2, -0.3, 0.2, -0.3], 0.06, '#c8a040', 0.04); band(g, [-0.2, 0.3, 0.2, 0.3], 0.06, '#c8a040', 0.04);
    g.restore();
  },
  box: [110, 104, 90],
};

// ------------------------------------------------------------
// SR メル：花の召喚師。花を挿したお団子髪・花びらのスカート・足元を歩く芽の精霊
// ------------------------------------------------------------
const MEL_PINK = '#ffd6e8', MEL_G = '#5fe38f';
function petal(g, x, y, ang, L, w, col) { g.save(); g.translate(x, y); g.rotate(ang); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, L * 0.5, 0, L); g.quadraticCurveTo(-w, L * 0.5, 0, 0); fo(g, lin(g, col, 0, 0, 0, L, 0.3, -0.25), 0.8); g.restore(); }
function flower(g, x, y, r, col, center = '#ffe14d', lw = 0.7) {
  for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ell(g, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.5, col, lw); }
  ell(g, x, y, r * 0.35, r * 0.35, center, lw * 0.8);
}
const mel = {
  body: { hr: 10.6, torso: 10, leg: 11, sh: 5, wa: 4, hip: 4.6, aw: 2.6, lw: 2.9 },
  face: { shape: 'round', eyes: 'big', mouth: 'cat', brow: 'soft', blush: true },
  stance: 'cheer', motion: 'cast', weapon: 'staff_mel',
  hero: { fh: [0.42, -0.4], wa: 0.2, bh: [-0.5, 0.0], ff: [0.22, 0.12], bf: [-0.24, 0], lean: -0.04 },
  legs: { col: '#ffffff', boot: '#5fb85a', bootH: 0.3, shoe: 'boot' },
  arms: { kind: 'short', col: MEL_PINK },
  ground(g, c) { // 足元を歩く芽の精霊
    const st = Math.sin(c.f * 1.6), x = -12, y = -1;
    ell(g, x - 1.6, y - 0.3 + Math.max(0, st) * -0.8, 1, 0.7, '#8a5a32', 0.6); ell(g, x + 1.6, y - 0.3 + Math.max(0, -st) * -0.8, 1, 0.7, '#8a5a32', 0.6);
    ell(g, x, y - 4, 3.6, 3.4, rad(g, '#f4e8c8', x, y - 4, 4), 0.9);
    ell(g, x + 1.2, y - 4.6, 0.4, 0.55, '#3a2a2a'); ell(g, x + 2.8, y - 4.6, 0.35, 0.5, '#3a2a2a');
    ell(g, x + 2, y - 3.2, 0.6, 0.3, rgba('#ff8aa8', 0.7));
    band(g, [x, y - 7.2, x - 0.4, y - 9.6], 0.6, MEL_G, 0.5);
    for (const s of [-1, 1]) { g.save(); g.translate(x - 0.4, y - 9.6); g.rotate(s * 0.9 + st * 0.1); ell(g, 0, -1.3, 1, 1.8, '#7ad86a', 0.6); g.restore(); }
  },
  hairBack(g, c) { // 後ろ髪と二つのお団子
    smooth(g, [-1.1, 0.8, -1.2, -0.1, -0.85, -0.85, 0.0, -1.15, 0.9, -0.85, 1.1, 0.0, 0.9, 0.8, 0.2, 0.6, -0.5, 0.8]); fo(g, hairGrad(g, c.col.hair), 1.2 * c.u);
    for (const [x, y] of [[-0.85, -0.85], [0.55, -1.05]]) { ell(g, x, y, 0.48, 0.46, hairGrad(g, c.col.hair, y - 0.5, y + 0.5), 1.1 * c.u); }
  },
  torso(g, c) {
    const o = { chest: 0.3 };
    body(g, c, MEL_PINK, o);
    clipBody(g, c, () => { band(g, [-c.S, -c.T * 0.55, c.W + 2, -c.T * 0.55], 1.2, MEL_G, 0.6); for (let i = 0; i < 3; i++) petal(g, 1.4, -c.T + 0.5, -0.8 + i * 0.8, 3.4, 1.4, '#ffffff'); }, o);
    flower(g, 1.4, -c.T + 0.8, 1.6, '#ff8ab8');
  },
  lowerFront(g, c) { // 花びらのスカート（二重）
    const top = -c.T * 0.32;
    for (let i = 0; i < 7; i++) { const a = -1.1 + i * 0.37; petal(g, 0.6 + Math.sin(a) * c.W, top, a * 0.55, c.T * 0.32 + c.leg * 0.5, 2.6, i % 2 ? '#ffb3d1' : MEL_PINK); }
    for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; petal(g, 0.6 + Math.sin(a) * c.W * 0.8, top, a * 0.5, c.T * 0.32 + c.leg * 0.32, 2.2, '#ffffff'); }
    for (let i = 0; i < 4; i++) petal(g, -c.W + i * c.W * 0.7, top - 0.4, -0.3 + i * 0.2, 2.6, 1.2, MEL_G);
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.3, -1.1, -0.32, -0.78, -0.92, -0.05, -1.14, 0.72, -0.98, 1.08, -0.44, 1.04, 0.2, 0.78, -0.15, 0.5, -0.05, 0.25, -0.2, -0.05, -0.08, -0.4, -0.18, -0.72, 0.3]);
    locks(g, c, c.col.hair, [[0.9, -0.2, 1.15, 0.4, 1.0, 0.9, 0.34], [-0.82, -0.1, -1.0, 0.45, -0.86, 0.9, 0.32]]);
    shine(g, c);
    flower(g, -0.6, -1.05, 0.34, '#ff8ab8', '#ffe14d', 0.6 * c.u);
    flower(g, 0.82, -1.0, 0.3, '#ffffff', '#ff8ab8', 0.6 * c.u);
    flower(g, 0.2, -1.15, 0.2, '#ffb3d1', '#ffe14d', 0.5 * c.u);
  },
  fx(g, c) { for (let i = 0; i < 4; i++) { const t = (c.f * 0.22 + i * 0.25) % 1; petal(g, -12 + i * 8 + Math.sin(t * 6 + i) * 3, -c.T * 2.2 + t * 34, t * 4 + i, 1.6, 0.8, rgba('#ffb3d1', 1 - t)); } },
  box: [104, 92, 80],
};

// ------------------------------------------------------------
// SR カイト：業火の拳士。炎の形の髪・長い鉢巻・はだけた道着・両拳の籠手
// ------------------------------------------------------------
const KAITO_R = '#ff6b3d';
const kaito = {
  body: { hr: 9, torso: 14.5, leg: 14, sh: 8.6, wa: 5, hip: 5.4, aw: 4.2, lw: 4.2, k: 1.05 },
  face: { shape: 'oval', eyes: 'fierce', mouth: 'grin', brow: 'angry', marks(g, c) { g.strokeStyle = rgba('#a84a3a', 0.8); g.lineWidth = 0.8 * c.u; g.beginPath(); g.moveTo(0.82, 0.3); g.lineTo(0.98, 0.42); g.stroke(); } },
  stance: 'brawler', motion: 'punch', weapon: 'fist_kaito', weapon2: 'fist_kaito',
  hero: { fh: [0.62, -0.06], bh: [0.18, 0.3], ff: [0.46, 0], bf: [-0.5, 0], lean: 0.1, drop: 0.1 },
  legs: { col: '#2a1a1a', boot: '#e8dcc8', bootH: 0.22, shoe: 'bare', wrap: '#e8dcc8' },
  arms: { kind: 'bare' },
  armF: { kind: 'bare', hook(g, c, p) { ell(g, p[0] + 0.4, p[1] + 0.2, 3.4, 2.6, lin(g, '#2a1a1a', 0, p[1] - 2, 0, p[1] + 2), 1); } },
  back(g, c) { glow(g, 0, -c.T * 0.6, 24, KAITO_R, 0.2); },
  torso(g, c) {
    const o = { chest: 1.6 };
    body(g, c, c.col.skin, o);
    clipBody(g, c, () => {
      g.strokeStyle = rgba('#6a3a1a', 0.4); g.lineWidth = 0.7; g.beginPath(); g.moveTo(-c.S * 0.4, -c.T + 6); g.quadraticCurveTo(1.4, -c.T + 8.4, 4, -c.T + 6); g.moveTo(1.6, -c.T + 7); g.lineTo(1.6, -c.T * 0.3); g.stroke();
      // はだけた道着
      pl(g, [-c.S * 1.2, -c.T - 2, 0.2, -c.T - 2, -0.6, -c.T * 0.42, -c.S * 1.2, -c.T * 0.3]); fo(g, lin(g, c.col.out, -c.S, -c.T, 0, 0), 1);
      pl(g, [c.S * 1.4, -c.T - 2, 4.4, -c.T - 2, 3.4, -c.T * 0.42, c.S * 1.4, -c.T * 0.3]); fo(g, lin(g, shade(c.col.out, 0.1), 0, -c.T, c.S, 0), 1);
      g.strokeStyle = KAITO_R; g.lineWidth = 0.9; g.beginPath(); g.moveTo(0.2, -c.T - 2); g.lineTo(-0.6, -c.T * 0.42); g.moveTo(4.4, -c.T - 2); g.lineTo(3.4, -c.T * 0.42); g.stroke();
    }, o);
    belt(g, c, -c.T * 0.34, '#1a1010', 3, null, 1.04);
    const w = wv(c, 4);
    ribbon(g, [-c.W, -c.T * 0.3, -c.W - 3 + w * 0.4, -c.T * 0.05, -c.W - 4 + w, 4], 2, 1.4, '#1a1010', 0.8);
  },
  lowerFront(g, c) { skirt(g, c, { top: -c.T * 0.24, len: c.T * 0.24 + 3, w0: c.W * 1.04, flare: c.H + 1.6, col: '#2a1a1a', folds: 2 }); },
  hairBack(g, c) {
    const w = wv(c, 1.2);
    ribbon(g, [-0.9, -0.5, -1.6, -0.4, -2.3 + w, -0.2 + c.sway * 0.08, -3.0 + w * 1.4, 0.2], 0.32, 0.2, KAITO_R, 0.7 * c.u);
    ribbon(g, [-0.9, -0.45, -1.5, -0.2, -2.0 + w, 0.25, -2.6 + w * 1.3, 0.75], 0.3, 0.18, '#d84a20', 0.7 * c.u);
  },
  hairFront(g, c) { // 燃え上がる髪
    cap(g, c, c.col.hair, [-1.06, 0.3, -1.12, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.04, 0.0, 0.62, -0.32, 0.0, -0.42, -0.5, -0.25, -0.75, 0.3]);
    const gr = g.createLinearGradient(0, -2.4, 0, -0.4); gr.addColorStop(0, '#ffe14d'); gr.addColorStop(0.4, '#ff9a3d'); gr.addColorStop(1, '#d83a1a');
    const s = Math.sin(c.f * 1.7) * 0.06;
    smooth(g, [1.05, -0.5, 1.45, -1.25 + s, 0.85, -1.05, 0.9, -1.9 - s, 0.35, -1.25, 0.1, -2.35 + s, -0.25, -1.3, -0.75, -1.95 - s, -0.8, -1.0, -1.35, -1.3 + s, -1.08, -0.45, 0, -0.6]);
    fo(g, gr, 1.1 * c.u);
    locks(g, c, c.col.hair, [[0.4, -0.6, 0.8, -0.3, 1.0, 0.05, 0.34], [0.05, -0.55, 0.3, -0.25, 0.32, 0.02, 0.28]]);
  },
  headwear(g, c) { // 鉢巻
    g.strokeStyle = OUT; g.lineWidth = 0.3; g.beginPath(); g.ellipse(0.05, -0.36, 1.04, 0.24, -0.1, Math.PI * 0.95, Math.PI * 2.06); g.stroke();
    g.strokeStyle = '#e8e0d0'; g.lineWidth = 0.2; g.stroke();
    ell(g, -0.92, -0.34, 0.16, 0.13, '#e8e0d0', 0.8 * c.u);
  },
  fx(g, c) {
    for (const p of [c.fp, c.bp]) {
      const x = (p[4] * Math.cos(c.lean) - p[5] * Math.sin(c.lean)) + c.hipX, y = (p[4] * Math.sin(c.lean) + p[5] * Math.cos(c.lean)) + c.hipY;
      glow(g, x, y, 6, KAITO_R, 0.55);
      flame(g, x - 0.5, y - 1, 4 + Math.sin(c.f * 2 + p[4]) * 1, 1.6, KAITO_R);
    }
  },
  box: [116, 100, 86],
};

// ------------------------------------------------------------
// SSR ルシア：光翼の聖女。白い大翼・光輪・ヴェール・宙に浮く長いドレス
// ------------------------------------------------------------
const LU_GOLD = '#ffd54f';
const lucia = {
  body: { hr: 8.8, torso: 13.5, leg: 15, sh: 5.8, wa: 4, hip: 4.8, aw: 2.6, lw: 3, hover: 6, k: 1.06 },
  face: { shape: 'oval', eyes: 'calm', mouth: 'smile', brow: 'soft' },
  stance: 'castReady', motion: 'cast', weapon: 'w_staff_7', wScale: 1.08,
  hero: { fh: [0.5, -0.2], wa: 0.1, bh: [0.3, 0.3], ff: [0.04, 0], bf: [-0.12, 0.05], tilt: -0.05 },
  legs: { col: '#ffffff', boot: '#ffe9a8', bootH: 0.2 },
  arms: { col: '#ffffff', bell: 2.6, bellTrim: LU_GOLD },
  back(g, c) {
    const fl = c.P.flap || 0;
    glow(g, 0, -c.T * 0.7, 34, '#fff0a0', 0.35);
    g.save(); g.translate(-c.S * 0.3, -c.T + 3); g.rotate(0.5);
    featherWing(g, 0, 0, -1, 24, { col: '#ffffff', col2: '#f4eee0', n: 7, flap: fl, edge2: '#e8d8a0' });
    g.restore(); g.save(); g.translate(c.S * 0.1, -c.T + 2.5); g.rotate(-0.4);
    featherWing(g, 0, 0, 1, 19, { col: '#fffaf0', col2: '#efe8d8', n: 6, flap: fl * 0.8, edge2: '#e8d8a0' });
    g.restore();
  },
  hairBack(g, c) {
    longHair(g, c, c.col.hair, { len: c.toHip + 0.8, w: 1.1, tips: 4, wind: 0.6 });
    // ヴェール（後ろに垂れる薄布）
    const L = c.toHip + 1.6, d = wv(c, 1);
    g.save(); g.globalAlpha = 0.7;
    pl(g, [0.4, -1.0, -0.9, -1.05, -1.5 + d * 0.4, L * 0.5, -1.9 + d, L, 0.2 + d * 0.5, L + 0.2, 0.0, L * 0.4]);
    fo(g, lin(g, '#ffffff', 0, -1, 0, L, 0, -0.15), 0.6 * c.u);
    g.restore();
  },
  torso(g, c) {
    const o = { chest: 0.5 };
    body(g, c, '#ffffff', o);
    clipBody(g, c, () => {
      pl(g, [-0.2, -c.T - 1, 3.2, -c.T - 1, 2.0, -c.T * 0.3, 0.8, -c.T * 0.3]); fo(g, '#fff6dc', 0.5);
      g.strokeStyle = LU_GOLD; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-0.2, -c.T - 1); g.lineTo(0.8, -c.T * 0.3); g.moveTo(3.2, -c.T - 1); g.lineTo(2.0, -c.T * 0.3); g.stroke();
    }, o);
    belt(g, c, -c.T * 0.32, LU_GOLD, 1.4, null);
    gem(g, 1.4, -c.T + 2.2, 1.2, '#ffb84d');
    // 胸元から下がる金の鎖と十字
    g.strokeStyle = LU_GOLD; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-1, -c.T + 0.5); g.quadraticCurveTo(1.4, -c.T + 5, 3.4, -c.T + 0.6); g.stroke();
  },
  lowerFront(g, c) {
    const top = -c.T * 0.32, len = c.T * 0.32 + c.leg * 1.0;
    skirt(g, c, { top, len: len * 1.05, w0: c.W, flare: c.H + 5.5, col: '#ffe9a8', folds: 0, trail: 5 });
    skirt(g, c, { top, len, w0: c.W, flare: c.H + 4.4, col: '#ffffff', hem: LU_GOLD, hemW: 1.0, folds: 4, trail: 4 });
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.4, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.06, 0.3, 0.75, -0.2, 0.38, -0.36, 0.0, -0.3, -0.4, -0.1, -0.74, 0.4]);
    locks(g, c, c.col.hair, [[0.88, -0.25, 1.12, 0.4, 1.02, 1.1, 0.34], [0.3, -0.45, 0.5, -0.1, 0.38, 0.1, 0.26]]);
    shine(g, c);
  },
  headwear(g, c) { // ヴェールの縁・小さな花冠・光輪
    const u = c.u;
    g.save(); g.globalAlpha = 0.75;
    g.beginPath(); g.moveTo(-1.18, 0.4); g.quadraticCurveTo(-1.3, -1.15, 0.2, -1.22); g.quadraticCurveTo(0.9, -1.15, 1.1, -0.7); g.lineTo(0.85, -0.68); g.quadraticCurveTo(0.6, -1.0, 0.0, -1.0); g.quadraticCurveTo(-1.0, -0.9, -0.95, 0.4); g.closePath();
    fo(g, '#ffffff', 0.6 * u); g.restore();
    for (let i = 0; i < 5; i++) { const a = Math.PI * (1.08 + i * 0.16); ell(g, Math.cos(a) * 1.02 + 0.05, Math.sin(a) * 0.9 - 0.1, 0.1, 0.1, i % 2 ? '#ffffff' : LU_GOLD, 0.5 * u); }
    halo(g, -0.1, -1.45, 0.78, 0.2, LU_GOLD, 0.12);
  },
  fx(g, c) { for (let i = 0; i < 4; i++) { const t = (c.f * 0.2 + i * 0.25) % 1; sparkle(g, -16 + i * 10 + Math.sin(i * 3) * 3, -10 - t * 40, 1.4 * (1 - t), '#fff6c0'); } },
  box: [128, 120, 104],
};

// ------------------------------------------------------------
// SSR ヴァルド：黒鉄の狂王。巨体の全身甲冑・棘の兜に王冠・裂けたマント・毛皮の肩掛け
// ------------------------------------------------------------
const IRON = '#3a3a46', VR = '#ff2a2a';
const vald = {
  body: { hr: 7.6, torso: 18, leg: 14, sh: 12, wa: 8, hip: 8, aw: 5.6, lw: 5.6, k: 1.22, neck: 0.3, neckW: 2.2, headFwd: 0.5, arm: 17 },
  face: { shape: 'square', eyes: 'none', mouth: 'none', brow: 'none', noNose: true, noEar: true },
  stance: 'king', motion: 'heavy', weapon: 'axe_vald', wScale: 1.18, heavy: true,
  hero: { fh: [0.5, 0.62], wa: 0.02, bh: [-0.2, 0.5], ff: [0.32, 0], bf: [-0.32, 0] },
  legs: { col: '#2a2a33', thick: 1.1, knee: IRON, boot: IRON, bootH: 0.62, bootW: 1.2, shoe: 'sabaton', shoeS: 1.3 },
  arms: { col: '#2a2a33', gaunt: IRON, gauntFrom: 0.35, elbow: '#4a4a56', hand: 'claw', handCol: IRON },
  armF: { col: '#2a2a33', gaunt: IRON, gauntFrom: 0.35, elbow: '#4a4a56', hand: 'claw', handCol: IRON, hook(g, c, p) { pauldron(g, p[0], p[1] - 1.4, 7.2, IRON, { spikes: 4, spikeCol: '#8a8a96', trim: VR }); } },
  back(g, c) {
    glow(g, 0, -c.T * 0.6, 36, VR, 0.2);
    cape(g, c, { len: c.T + c.leg * 0.85, w: c.S * 1.3, col: '#4a0a0a', tatter: 8, flow: 8, dy: -1, lining: '#1a0404' });
  },
  torso(g, c) {
    const o = { chest: 1.2, ww: 1.02 };
    body(g, c, IRON, o);
    clipBody(g, c, () => {
      for (let i = 0; i < 4; i++) { const y = -c.T * 0.42 + i * 2.6; pl(g, [-c.W - 1, y, c.W + 2, y - 0.4, c.W + 2, y + 2.2, -c.W - 1, y + 2.4]); fo(g, lin(g, '#4a4a56', 0, y, 0, y + 2.4), 0.8); }
      g.strokeStyle = rgba('#ffffff', 0.25); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-2, -c.T + 3); g.quadraticCurveTo(2, -c.T * 0.7, 1.5, -c.T * 0.45); g.stroke();
      g.strokeStyle = VR; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-c.S * 0.6, -c.T + 5); g.lineTo(1.4, -c.T * 0.5); g.lineTo(c.S * 0.8, -c.T + 5); g.stroke();
    }, o);
    // 胸の髑髏の紋
    const x = 1.6, y = -c.T * 0.66;
    ell(g, x, y, 2.4, 2.2, rad(g, '#c8c0b0', x, y, 2.6), 0.8); ell(g, x - 0.8, y, 0.6, 0.7, VR); ell(g, x + 0.9, y, 0.6, 0.7, VR);
    // 黒い毛皮の肩掛け
    for (let i = 0; i < 7; i++) { const t = i / 6, px = -c.S * 1.0 + c.S * 2 * t, py = -c.T + 0.8 + Math.sin(t * Math.PI) * -1.2; ell(g, px + 0.6, py, 2.6, 2.2, rad(g, '#2a2224', px, py, 2.8, 0.2, -0.2), 0.8); }
    belt(g, c, -c.T * 0.2, '#1a1a20', 3, VR, 1.04);
  },
  lowerFront(g, c) {
    for (const s of [-1, 1]) { pl(g, [s * c.W * 0.2, -c.T * 0.06, s * (c.H + 1.8), 0, s * (c.H + 2.4), 6, s * c.W * 0.4, 5.6]); fo(g, lin(g, IRON, 0, 0, 0, 6), 0.9); }
    pl(g, [-1.4, -c.T * 0.1, 3.6, -c.T * 0.1, 3.2 + wv(c, 1.5), c.leg * 0.55, 1.1, c.leg * 0.64, -1.2 + wv(c, 1.5), c.leg * 0.55]); fo(g, lin(g, '#4a0a0a', 0, 0, 0, c.leg * 0.6), 1);
  },
  headwear(g, c) { // 兜（T字の覗き穴・赤い眼光）と鉄の王冠
    const u = c.u;
    smooth(g, [-1.1, 0.9, -1.15, -0.3, -0.7, -1.0, 0.2, -1.12, 0.95, -0.8, 1.15, -0.1, 1.1, 0.7, 0.7, 1.15, -0.4, 1.15]);
    fo(g, lin(g, IRON, -1, -1, 1, 1, 0.4, -0.4), 1.2 * u);
    g.strokeStyle = rgba('#ffffff', 0.25); g.lineWidth = 0.08; g.beginPath(); g.moveTo(-0.7, -0.6); g.quadraticCurveTo(0, -1.0, 0.7, -0.7); g.stroke();
    // 覗き穴
    pl(g, [-0.3, 0.12, 1.1, 0.08, 1.1, 0.3, 0.55, 0.32, 0.55, 0.9, 0.32, 0.9, 0.32, 0.32, -0.3, 0.34]); fo(g, '#0a0608', 0);
    glow(g, 0.0, 0.22, 0.6, VR, 0.85); glow(g, 0.8, 0.2, 0.5, VR, 0.85);
    ell(g, 0.0, 0.22, 0.16, 0.06, '#ffd0d0'); ell(g, 0.8, 0.2, 0.13, 0.05, '#ffd0d0');
    // 呼吸孔
    for (let i = 0; i < 3; i++) ell(g, 0.75, 0.48 + i * 0.14, 0.05, 0.03, '#0a0608');
    // 角
    for (const [x, s] of [[-0.7, -1], [0.8, 1]]) { smooth(g, [x - 0.15, -0.6, x + s * 0.3, -1.3, x + s * 0.9, -1.75, x + s * 0.55, -1.15, x + 0.2, -0.55]); fo(g, lin(g, '#8a8a96', x, -1.7, x, -0.5), 1 * u); }
    crown(g, c, '#2a2a33', { y: -0.95, w: 0.72, h: 0.62, n: 4, gem: VR, rot: -0.12 });
  },
  fx(g, c) { for (let i = 0; i < 4; i++) { const t = (c.f * 0.25 + i * 0.25) % 1; g.fillStyle = rgba(VR, 0.75 * (1 - t)); g.fillRect(-16 + i * 10, -6 - t * 40, 1.4, 1.4); } },
  box: [150, 126, 110],
};

// ------------------------------------------------------------
// SSR シルフィ：風奏の弓姫。長い耳・葉の冠・風に舞う長い髪・葉を重ねたドレス・風の翼
// ------------------------------------------------------------
const SY_G = '#2fd08a', SY_P = '#e8fff2';
const sylph = {
  body: { hr: 8.6, torso: 13.5, leg: 17.5, sh: 5.6, wa: 3.8, hip: 4.6, aw: 2.5, lw: 2.9, k: 1.06 },
  face: { shape: 'sharp', eyes: 'calm', mouth: 'smile', brow: 'soft', ears: 'elf' },
  stance: 'archerElegant', motion: 'draw', weapon: 'w_bow_4', wScale: 1.1,
  hero: { fh: [0.92, 0.12], wa: 0.1, bh: [0.08, 0.12], draw: 1, ff: [0.3, 0], bf: [-0.3, 0.06], lean: -0.04 },
  legs: { col: '#d8f8e8', boot: '#7ad8a8', bootH: 0.5, shoe: 'boot' },
  arms: { kind: 'short', col: SY_P },
  back(g, c) { // 透き通った風の翼（葉の形）
    const fl = c.P.flap || 0;
    g.save(); g.globalAlpha = 0.6;
    for (const [s, L, a] of [[-1, 24, -0.4], [-1, 18, 0.2], [1, 18, -0.6]]) {
      g.save(); g.translate(s < 0 ? -c.S * 0.3 : c.S * 0.2, -c.T + 3); g.rotate(s * (a - fl * 0.25) - (s < 0 ? 0.6 : 0.3)); g.scale(s, 1);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, -L * 0.45, L, -L * 0.15); g.quadraticCurveTo(L * 0.6, L * 0.12, 0, 0);
      fo(g, lin(g, '#c8ffe8', 0, -L * 0.3, L, 0, 0.2, -0.2), 0.7);
      g.strokeStyle = rgba('#ffffff', 0.9); g.lineWidth = 0.4; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, -L * 0.2, L, -L * 0.15); g.stroke();
      g.restore();
    }
    g.restore();
    const w = wv(c, 6), y = -c.T * 0.36;
    ribbon(g, [0, y, -6, y + 2, -13 + w, y + 0 + c.sway, -20 + w * 1.4, y + 3 - (c.wind || 0) * 3], 2, 1.2, rgba('#9ff0c8', 0.9), 0.8);
  },
  hairBack(g, c) { longHair(g, c, c.col.hair, { len: c.toHip + 1.8, w: 1.2, tips: 5, wind: 1.6, front: 0.0 }); },
  torso(g, c) {
    const o = { chest: 0.4 };
    body(g, c, SY_P, o);
    clipBody(g, c, () => { for (let i = 0; i < 4; i++) { const y = -c.T + 3 + i * 2.6; g.save(); g.translate(1.4, y); g.rotate(0.5); ell(g, 0, 0, 2.4, 1.0, i % 2 ? '#7ad8a8' : '#9ff0c8', 0.5); g.restore(); } }, o);
    belt(g, c, -c.T * 0.36, '#d4c27a', 1.2, null);
  },
  lowerFront(g, c) { // 葉の重なったスカート（前が短く後ろが長い）
    const top = -c.T * 0.34;
    for (let i = 0; i < 7; i++) { const t = i / 6, x = -c.W + t * (c.W * 2 + 1), L = (c.T * 0.34 + c.leg * (0.85 - t * 0.5)); g.save(); g.translate(x, top); g.rotate(0.15 - t * 0.35); g.beginPath(); g.moveTo(-1.8, 0); g.quadraticCurveTo(-2.4, L * 0.6, 0, L); g.quadraticCurveTo(2.4, L * 0.6, 1.8, 0); fo(g, lin(g, i % 2 ? '#7ad8a8' : '#c8f8e0', 0, 0, 0, L, 0.25, -0.3), 0.8); g.strokeStyle = rgba('#2f8a5a', 0.5); g.lineWidth = 0.35; g.beginPath(); g.moveTo(0, 0.5); g.lineTo(0, L - 1); g.stroke(); g.restore(); }
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.4, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.06, 0.3, 0.82, -0.2, 0.4, -0.38, 0.0, -0.28, -0.42, -0.08, -0.74, 0.4]);
    locks(g, c, c.col.hair, [[0.88, -0.3, 1.14, 0.4, 1.0, 1.2, 0.34], [0.45, -0.5, 0.7, -0.15, 0.6, 0.08, 0.28]]);
    shine(g, c);
  },
  headwear(g, c) { // 葉の冠
    const u = c.u;
    g.strokeStyle = OUT; g.lineWidth = 0.14; g.beginPath(); g.ellipse(0.05, -0.62, 1.0, 0.32, -0.15, Math.PI, TAU); g.stroke();
    g.strokeStyle = '#d4c27a'; g.lineWidth = 0.08; g.stroke();
    for (let i = 0; i < 7; i++) { const a = Math.PI * (1.05 + i * 0.15), x = 0.05 + Math.cos(a) * 1.0, y = -0.62 + Math.sin(a) * 0.32; g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2 + 0.3); ell(g, 0, -0.18, 0.1, 0.24, i % 2 ? '#2fd08a' : '#7af0b8', 0.6 * u); g.restore(); }
    gem(g, 0.7, -0.78, 0.12, '#9ff0c8', 0.5 * u);
  },
  fx(g, c) { for (let i = 0; i < 4; i++) { const t = (c.f * 0.25 + i * 0.25) % 1, x = 10 - t * 34 + i * 3, y = -c.T * 1.6 + Math.sin(t * 7 + i) * 6 + i * 6; g.save(); g.translate(x, y); g.rotate(t * 8); ell(g, 0, 0, 1.4, 0.6, rgba(SY_G, 0.9 * (1 - t)), 0); g.restore(); } },
  box: [128, 114, 98],
};

// ------------------------------------------------------------
// SSR イグニス：紅蓮の魔導師。羊のように巻いた角・毛先が炎になる長髪・燃える裾のローブ
// ------------------------------------------------------------
const IG_R = '#5a1a10', IG_Y = '#ffcc4d';
const ignis = {
  body: { hr: 8.8, torso: 14, leg: 16, sh: 6.2, wa: 4.2, hip: 5, aw: 2.8, lw: 3.2, k: 1.06 },
  face: { shape: 'sharp', eyes: 'sharp', mouth: 'smirk', brow: 'angry' },
  stance: 'grimoire', motion: 'book', weapon: 'w_tome_4', wScale: 1.1,
  hero: { fh: [0.7, 0.2], bh: [-0.3, -0.55], ff: [0.2, 0], bf: [-0.24, 0], lean: -0.02 },
  legs: { col: '#2a0a08', boot: '#3a1a10', bootH: 0.4 },
  arms: { col: IG_R, bell: 2.8, bellTrim: IG_Y },
  back(g, c) {
    glow(g, 0, -c.T * 0.6, 32, '#ff6b3d', 0.3);
    cape(g, c, { len: c.T + c.leg * 0.9, w: c.S * 1.4, col: '#8a1a0a', flow: 8, dy: 0, lining: '#3a0a04', trim: IG_Y });
  },
  hairBack(g, c) { // 毛先が炎になる髪
    const L = c.toHip + 0.6, d = wv(c, 1);
    longHair(g, c, c.col.hair, { len: L, w: 1.2, tips: 4, wind: 1, dark: -0.15, jag: true });
    for (let i = 0; i < 5; i++) { const x = -1.35 + d + i * 0.38, y = L - (i % 2) * 0.3; flame(g, x, y + 0.5, 0.9 + (i % 2) * 0.3 + Math.sin(c.f * 1.9 + i) * 0.12, 0.2, '#ff8a3d', '#ffe14d'); }
  },
  torso(g, c) {
    const o = { chest: 0.5 };
    body(g, c, IG_R, o);
    clipBody(g, c, () => {
      pl(g, [0.4, -c.T - 1, 2.8, -c.T - 1, 2.0, 1, 1.0, 1]); fo(g, '#3a0a06', 0.6);
      g.strokeStyle = IG_Y; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0.4, -c.T - 1); g.lineTo(1.0, 1); g.moveTo(2.8, -c.T - 1); g.lineTo(2.0, 1); g.stroke();
    }, o);
    belt(g, c, -c.T * 0.34, '#2a0a06', 2, IG_Y);
    gem(g, 1.6, -c.T + 2.6, 1.3, '#ff6b3d');
    pl(g, [-c.S * 0.7, -c.T + 0.8, -c.S * 0.85, -c.T - 4.4, -0.6, -c.T - 2.2, c.S * 0.75, -c.T - 4.2, c.S * 0.6, -c.T + 0.8]);
    fo(g, lin(g, '#8a1a0a', 0, -c.T - 4.4, 0, -c.T + 1), 1);
    g.strokeStyle = IG_Y; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-c.S * 0.85, -c.T - 4.2); g.lineTo(-0.6, -c.T - 2); g.lineTo(c.S * 0.75, -c.T - 4); g.stroke();
  },
  lowerFront(g, c) { // 燃える裾のローブ
    const top = -c.T * 0.34, len = c.T * 0.34 + c.leg * 0.86;
    skirt(g, c, { top, len, w0: c.W, flare: c.H + 4, col: IG_R, hem: '#2a0604', hemW: 1.4, folds: 3, trail: 3 });
    const sw = -((c.wind || 0) + (c.sway || 0) * 0.3) * 3;
    for (let i = 0; i < 6; i++) { const t = i / 5, x = -(c.H + 4) + sw + t * (c.H + 4) * 2; flame(g, x, top + len + 0.6, 2.4 + Math.sin(c.f * 2 + i * 1.7) * 0.8 + (i % 2), 1.1, '#ff6b3d', '#ffe14d'); }
  },
  hairFront(g, c) {
    cap(g, c, c.col.hair, [-1.06, 0.35, -1.13, -0.32, -0.8, -0.93, -0.05, -1.16, 0.72, -0.99, 1.08, -0.44, 1.06, 0.2, 0.7, -0.3, 0.2, -0.38, -0.3, -0.2, -0.74, 0.35]);
    locks(g, c, c.col.hair, [[0.6, -0.7, 1.0, -0.3, 1.05, 0.3, 0.42], [0.2, -0.65, 0.4, -0.25, 0.3, 0.12, 0.3], [0.9, -0.2, 1.16, 0.45, 1.05, 1.0, 0.32]]);
    shine(g, c, -0.6, 0.65);
  },
  headwear(g, c) { // 巻いた角
    const u = c.u;
    for (const [x, s, col] of [[-0.55, -1, '#3a1410'], [0.6, 1, '#5a2018']]) {
      g.beginPath(); g.moveTo(x, -0.7);
      g.bezierCurveTo(x + s * 0.1, -1.4, x + s * 0.95, -1.5, x + s * 0.95, -0.95);
      g.bezierCurveTo(x + s * 0.95, -0.6, x + s * 0.55, -0.55, x + s * 0.5, -0.82);
      g.bezierCurveTo(x + s * 0.48, -1.0, x + s * 0.68, -1.05, x + s * 0.7, -0.92);
      g.bezierCurveTo(x + s * 0.6, -1.25, x + s * 0.2, -1.1, x + s * 0.25, -0.62);
      g.closePath(); fo(g, lin(g, col, x - 1, -1.5, x + 1, -0.5, 0.35, -0.35), 1 * u);
      g.strokeStyle = rgba(IG_Y, 0.5); g.lineWidth = 0.05; g.beginPath(); g.moveTo(x + s * 0.2, -1.1); g.quadraticCurveTo(x + s * 0.7, -1.35, x + s * 0.85, -1.0); g.stroke();
    }
  },
  front(g, c) { // 周りを巡る炎の玉
    for (let i = 0; i < 3; i++) {
      const a = c.f * 0.6 + i * TAU / 3, x = Math.cos(a) * (c.S + 10), y = -c.T * 0.5 + Math.sin(a) * 5 - 4;
      if (Math.sin(a) < -0.3) continue;
      glow(g, x, y, 5, '#ff6b3d', 0.6); flame(g, x, y + 1.6, 4, 1.4, '#ff8a3d', '#ffe14d');
    }
  },
  box: [122, 108, 94],
};

// ------------------------------------------------------------
// SSR グラキエス：氷竜騎士。氷の角の兜・氷晶の翼のマント・霜の鎧・凍てつく槍
// ------------------------------------------------------------
const GL_B = '#2a4a6b', GL_ICE = '#cfefff';
function crystal(g, x, y, L, w, ang, a = 0.9, lw = 0.8) {
  g.save(); g.translate(x, y); g.rotate(ang);
  pl(g, [0, 0, w, -L * 0.2, w * 0.6, -L * 0.85, 0, -L, -w * 0.6, -L * 0.85, -w, -L * 0.2]);
  fo(g, (() => { const gr = g.createLinearGradient(-w, 0, w, -L); gr.addColorStop(0, rgba('#ffffff', a)); gr.addColorStop(0.5, rgba('#9fdcff', a)); gr.addColorStop(1, rgba('#3a8ad8', a)); return gr; })(), lw);
  g.strokeStyle = rgba('#ffffff', 0.8); g.lineWidth = lw * 0.4; g.beginPath(); g.moveTo(0, -L * 0.1); g.lineTo(0, -L * 0.9); g.stroke();
  g.restore();
}
const glacies = {
  body: { hr: 8.4, torso: 15, leg: 16, sh: 8, wa: 5, hip: 5.4, aw: 3.6, lw: 4, k: 1.1 },
  face: { shape: 'sharp', eyes: 'sharp', mouth: 'flat', brow: 'angry', ey: 0.3 },
  stance: 'lance', motion: 'thrust', weapon: 'w_spear_5', wScale: 1.1,
  hero: { fh: [0.62, 0.25], wa: 1.0, bh: 'grip:12', ff: [0.42, 0], bf: [-0.4, 0], lean: 0.08 },
  legs: { col: '#1a2a40', knee: GL_ICE, boot: '#9ab8d0', bootH: 0.62, shoe: 'sabaton' },
  arms: { col: '#1a2a40', gaunt: '#9ab8d0', gauntFrom: 0.4, elbow: GL_ICE },
  armF: { col: '#1a2a40', gaunt: '#9ab8d0', gauntFrom: 0.4, elbow: GL_ICE, hook(g, c, p) { pauldron(g, p[0] + 0.3, p[1] - 0.8, 5.2, '#9ab8d0', { trim: '#59c8ff' }); for (let i = 0; i < 3; i++) crystal(g, p[0] - 2 + i * 2.2, p[1] - 3.6, 4 + i, 1, -0.5 + i * 0.35); } },
  back(g, c) { // 氷晶の竜翼（マント）
    glow(g, 0, -c.T * 0.6, 30, '#59c8ff', 0.25);
    const fl = c.P.flap || 0;
    for (const [s, sz] of [[-1, 1], [1, 0.75]]) {
      g.save(); g.translate(s < 0 ? -c.S * 0.4 : c.S * 0.2, -c.T + 2); g.scale(s, 1); g.rotate(-fl * 0.2);
      for (let i = 0; i < 5; i++) crystal(g, i * 2.2 * sz, i * 1.8 * sz, (26 - i * 3.6) * sz, 2.6 * sz, -1.25 + i * 0.32, 0.85);
      g.restore();
    }
    cape(g, c, { len: c.T + c.leg * 0.6, w: c.S * 1.2, col: '#1a3a5a', flow: 7, dy: 0, tatter: 6, trim: GL_ICE });
  },
  hairBack(g, c) { locks(g, c, c.col.hair, [[-0.7, 0.0, -1.3, 0.4, -1.45 + wv(c, 0.5), 1.0, 0.55], [-0.5, 0.3, -0.9, 0.8, -0.9 + wv(c, 0.5), 1.3, 0.45]]); },
  torso(g, c) {
    const o = { chest: 1.0 };
    body(g, c, GL_B, o);
    clipBody(g, c, () => {
      pl(g, [-c.S, -c.T - 1, c.S + 1, -c.T - 1, c.S * 0.9, -c.T + 6, 0.6, -c.T * 0.4, -c.S * 0.9, -c.T + 6]); fo(g, lin(g, '#9ab8d0', 0, -c.T, 0, -c.T * 0.4, 0.4, -0.3), 0.9);
      g.strokeStyle = '#59c8ff'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-c.S * 0.9, -c.T + 6); g.lineTo(0.6, -c.T * 0.4); g.lineTo(c.S * 0.9, -c.T + 6); g.stroke();
    }, o);
    snowflake(g, 1.0, -c.T * 0.68, 2.4, '#ffffff', 0.7);
    belt(g, c, -c.T * 0.24, '#1a2a40', 2.2, GL_ICE);
  },
  lowerFront(g, c) { skirt(g, c, { top: -c.T * 0.2, len: c.T * 0.2 + c.leg * 0.42, w0: c.W, flare: c.H + 2.6, col: GL_B, jag: 5, jagD: 2.2, hem: GL_ICE, hemW: 0, folds: 2 }); },
  headwear(g, c) { // 氷竜の兜（顔は見える）
    const u = c.u;
    g.save(); g.beginPath(); g.rect(-2, -2, 4, 1.6); g.clip();
    smooth(g, [-1.15, 0.2, -1.2, -0.5, -0.7, -1.1, 0.2, -1.22, 0.95, -0.95, 1.2, -0.45, 1.15, -0.25, 0.4, -0.45, -0.3, -0.35, -0.8, 0.2]);
    fo(g, lin(g, '#9ab8d0', -1, -1.2, 1, 0, 0.4, -0.35), 1.2 * u);
    g.restore();
    pl(g, [-0.2, -0.5, 1.2, -0.55, 1.28, -0.3, -0.1, -0.28]); fo(g, lin(g, GL_ICE, 0, -0.55, 0, -0.28), 1 * u);
    pl(g, [-0.75, -0.2, -0.3, -0.2, -0.25, 0.65, -0.62, 0.85, -0.85, 0.4]); fo(g, lin(g, '#9ab8d0', -0.8, 0, -0.2, 0.8), 1 * u);
    // 大きな氷の角（後ろへ反る）
    for (const [x, y, L, a] of [[-0.5, -0.95, 2.0, -1.25], [0.15, -1.05, 1.6, -0.95]]) crystal(g, x, y, L, 0.26, a, 1, 0.9 * u);
    crystal(g, 0.5, -1.0, 0.9, 0.18, -0.4, 1, 0.9 * u);
  },
  fx(g, c) { for (let i = 0; i < 4; i++) { const t = (c.f * 0.2 + i * 0.25) % 1; snowflake(g, -16 + i * 10, -c.T * 2.4 + t * 40, 1.2, rgba('#cfefff', 0.9 * (1 - t)), 0.4); } },
  box: [140, 116, 100],
};

export const DESIGNS_B = {
  sr_aria: aria, sr_gale: gale, sr_nox: nox, sr_rin: rin, sr_mel: mel, sr_kaito: kaito,
  ssr_lucia: lucia, ssr_vald: vald, ssr_sylph: sylph, ssr_ignis: ignis, ssr_glacies: glacies,
};
void headClip; void gear; void lock; void band;
