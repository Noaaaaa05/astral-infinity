// =============================================================
// 戦闘用のキャラクター・召喚体スプライト
//   ・キャラクターは charArt.js の骨格（デフォルメ）で描き、アニメ・フレーム・
//     装備武器ごとにオフスクリーンへキャッシュする。左右反転は描画時に行う。
//   ・召喚体はキャラクターごとに見た目が異なる（ポムは光の精霊、メルは芽の精霊、
//     ノワールは王冠の骸骨…）。性能（攻撃・判定）は戦闘エンジン側のまま変えない。
// =============================================================
import { sprite, spriteScale } from './sprites.js';
import { drawHero, heroBox, HERO_ANIMS } from './charArt.js';
import { OUT, TAU, shade, rgba, lin, rad, fo, smooth, pl, lock, ell, glow, star, sparkle } from './charParts.js';

/** 1 枚あたりのピクセル数の上限（巨大なキャラでもメモリを使い過ぎない） */
const MAX_PIX = 170000;

export function heroSpriteKey(def, anim, frame, weaponId) {
  return 'hero_' + def.id + '_' + anim + frame + '_' + (weaponId || '');
}
export function heroSprite(def, anim, frame, weaponId) {
  const n = HERO_ANIMS[anim] || 1;
  const f = ((frame % n) + n) % n;
  const box = heroBox(def);
  const s = Math.min(spriteScale(), Math.sqrt(MAX_PIX / (box.w * box.h)));
  return sprite(heroSpriteKey(def, anim, f, weaponId), box.w, box.h, box.ax, box.ay, (g) => {
    drawHero(g, def, anim, f, { mode: 'chibi', weaponId });
  }, s);
}

// ------------------------------------------------------------
// 召喚体
// ------------------------------------------------------------
const STYLE_BY_CHAR = {
  n_pomu: 'puff', sr_mel: 'sprout', r_zeke: 'wisp', ur_noir: 'ghostSkull', sr_aria: 'star', ssr_lucia: 'angel',
  lr_seraphina: 'sun', gr_arcadia: 'glyph', mr_zenova: 'starling', ssr_ignis: 'ember', ur_chronoa: 'gear', sr_rin: 'gear',
  ex_voidzero: 'voidEye', lr_abyss: 'bat', ur_raizel: 'spark', r_bolg: 'spark', r_yuki: 'frost', ssr_glacies: 'frost',
  sr_gale: 'leaf', ssr_sylph: 'leaf',
};
const STYLE_BY_ELEM = { fire: 'ember', ice: 'frost', thunder: 'spark', wind: 'leaf', light: 'angel', dark: 'bat' };
const SKELETON_BY_CHAR = { ur_noir: 'skeletonKing', ex_voidzero: 'boneHusk' };

export function summonStyle(charDef, kind) {
  if (kind === 'skeleton') return SKELETON_BY_CHAR[charDef.id] || 'skeleton';
  return STYLE_BY_CHAR[charDef.id] || STYLE_BY_ELEM[charDef.element] || 'puff';
}

const SUMMON = {
  puff(g, f, col) { // ポム：ふわふわの光の精霊
    const pts = []; for (let i = 0; i < 10; i++) { const a = i * TAU / 10, r = i % 2 ? 7.2 : 8.4; pts.push(Math.cos(a) * r, Math.sin(a) * r * 0.92); }
    smooth(g, pts); fo(g, rad(g, '#fffbe8', 0, 0, 9, 0.5, -0.1), 1);
    for (const s of [-1, 1]) { g.save(); g.translate(s * 2.6, -7.4); g.rotate(s * 0.7 + Math.sin(f * 1.6) * 0.1); ell(g, 0, -2, 1.5, 2.8, '#8ae07a', 0.8); g.restore(); }
    ell(g, 1.2, -0.4, 0.8, 1.2, '#3a2a3a'); ell(g, 4.6, -0.4, 0.8, 1.2, '#3a2a3a');
    ell(g, -0.6, 2, 1.2, 0.6, rgba('#ff8aa8', 0.6)); ell(g, 5.6, 2, 1, 0.5, rgba('#ff8aa8', 0.6));
  },
  sprout(g, f) { // メル：歩く芽の精霊
    const st = Math.sin(f * 1.6);
    ell(g, -3, 8 + Math.max(0, st) * -1.4, 1.8, 1.2, '#8a5a32', 0.8); ell(g, 3, 8 + Math.max(0, -st) * -1.4, 1.8, 1.2, '#8a5a32', 0.8);
    ell(g, 0, 0, 7, 6.6, rad(g, '#f4e8c8', 0, 0, 7.5), 1);
    ell(g, 2, -1, 0.8, 1.1, '#3a2a2a'); ell(g, 5, -1, 0.7, 1, '#3a2a2a'); ell(g, 3.6, 1.6, 1.1, 0.5, rgba('#ff8aa8', 0.7));
    g.strokeStyle = OUT; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -6.4); g.lineTo(-0.8, -11); g.stroke(); g.strokeStyle = '#5fe38f'; g.lineWidth = 1; g.stroke();
    for (const s of [-1, 1]) { g.save(); g.translate(-0.8, -11); g.rotate(s * 0.9 + st * 0.12); ell(g, 0, -2.4, 1.8, 3.2, '#7ad86a', 0.8); g.restore(); }
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ell(g, -0.8 + Math.cos(a) * 1.1, -13.4 + Math.sin(a) * 1.1, 0.9, 0.9, '#ff8ab8', 0.5); }
  },
  wisp(g, f, col) { // ジーク：鬼火
    glow(g, 0, 0, 12, '#7cff9a', 0.6);
    g.beginPath(); lock(g, 0, 5, -2 + Math.sin(f) * 1.5, -3, -1 + Math.sin(f * 1.3) * 2, -12, 9); fo(g, rgba('#c8ffd8', 0.9), 0.8);
    ell(g, 0, 1, 4.6, 4.6, rad(g, '#e8fff0', 0, 1, 5), 0.8);
    ell(g, -1.4, 0.6, 0.8, 1.2, '#1a3a2a'); ell(g, 1.6, 0.6, 0.8, 1.2, '#1a3a2a');
  },
  ghostSkull(g, f) { // ノワール：鬼火をまとう髑髏
    glow(g, 0, 0, 13, '#7cff9a', 0.55);
    g.beginPath(); lock(g, -4, 0, -8, 4, -13, 2 + Math.sin(f) * 2, 6); fo(g, rgba('#7cff9a', 0.6), 0);
    smooth(g, [-6, 0, -5.6, -5, 0, -7, 5.6, -5, 6, 0, 3.6, 3, 3, 6, -3, 6, -3.6, 3]); fo(g, rad(g, '#e8e2d0', 0, -1, 7, 0.3, -0.3), 1);
    for (const s of [-1, 1]) { ell(g, s * 2.4, -0.4, 1.7, 2, '#0a0810'); glow(g, s * 2.4, -0.4, 3, '#7cff9a', 0.8); }
    pl(g, [-0.6, 2.2, 0.6, 2.2, 0, 1.2]); fo(g, '#0a0810', 0);
  },
  star(g, f) { // アリア：星の使い
    glow(g, 0, 0, 13, '#c8d4ff', 0.6);
    g.save(); g.rotate(f * 0.4); star(g, 0, 0, 8, '#fff6c0', 5, 0.48); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke(); g.restore();
    ell(g, -1.4, -0.6, 0.7, 1, '#3a2a5a'); ell(g, 1.8, -0.6, 0.6, 0.9, '#3a2a5a');
    g.strokeStyle = '#ffe28a'; g.lineWidth = 0.9; g.beginPath(); g.ellipse(0, -10, 4, 1.2, 0, 0, TAU); g.stroke();
  },
  angel(g, f, col) { // 光の小天使
    const w = [0, 0.5, 1, 0.5][f & 3];
    for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.translate(5, -2); g.rotate(-0.4 - w * 0.4); for (let i = 0; i < 3; i++) { ell(g, 3 + i * 1.6, -1 + i * 1.6, 4 - i * 0.6, 1.6, '#ffffff', 0.7, 0.6 + i * 0.25); } g.restore(); }
    ell(g, 0, 0, 6.4, 6.4, rad(g, '#ffffff', 0, 0, 7, 0.3, -0.15), 1);
    ell(g, 0, 0, 6.4, 6.4, rgba(col || '#ffe28a', 0.25));
    ell(g, 1.4, -0.4, 0.7, 1.1, '#3a2a3a'); ell(g, 4, -0.4, 0.6, 1, '#3a2a3a');
    g.strokeStyle = '#ffd54f'; g.lineWidth = 1.1; g.beginPath(); g.ellipse(0, -9.4, 4.4, 1.3, 0, 0, TAU); g.stroke();
  },
  sun(g, f) { // セラフィナ：小さな太陽の熾天使
    glow(g, 0, 0, 16, '#ffcf3f', 0.6);
    g.save(); g.rotate(f * 0.3); for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); pl(g, [-1.4, -6, 0, -12, 1.4, -6]); fo(g, '#fff2a0', 0.6); } g.restore();
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { g.save(); g.scale(s, 1); g.rotate(-0.9 + k * 0.9); ell(g, 9, 0, 4, 1.4, '#fffaf0', 0.6); g.restore(); }
    ell(g, 0, 0, 5.6, 5.6, rad(g, '#fff6c0', 0, 0, 6.2, 0.3, -0.2), 1); ell(g, 0, 0, 2.4, 2.4, '#ff8a3d', 0.6);
  },
  glyph(g, f) { // アルカディア：回る神紋
    glow(g, 0, 0, 16, '#ffd700', 0.5);
    g.save(); g.rotate(f * 0.35);
    g.strokeStyle = OUT; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.stroke(); g.strokeStyle = '#ffd700'; g.lineWidth = 1.6; g.stroke();
    g.strokeStyle = '#fff6c0'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6 * 2; g.lineTo(Math.cos(a) * 6.5, Math.sin(a) * 6.5); } g.stroke();
    g.restore();
    ell(g, 0, 0, 2.4, 2.4, rad(g, '#ffffff', 0, 0, 2.6), 0.8);
  },
  starling(g, f) { // ゼノヴァ：星座の鳥
    glow(g, 0, 0, 14, '#3df5ff', 0.45);
    const w = [0, 0.5, 1, 0.5][f & 3] * 3;
    const P = [-10, -3 - w, -5, -1, 0, -2, 5, 1, 10, -1, 5, 3, 0, 2, -5, 3, -10, -3 - w];
    g.strokeStyle = rgba('#3df5ff', 0.8); g.lineWidth = 0.8; g.beginPath(); for (let i = 0; i < P.length; i += 2) g.lineTo(P[i], P[i + 1]); g.stroke();
    for (let i = 0; i < P.length - 2; i += 2) sparkle(g, P[i], P[i + 1], 1.6, '#ffffff');
    ell(g, 3, 0, 3, 2.4, rad(g, '#1a1a4a', 3, 0, 3.4), 0.8); ell(g, 4.4, -0.4, 0.6, 0.6, '#3df5ff');
  },
  ember(g, f) { // 炎の精
    glow(g, 0, 0, 13, '#ff6b3d', 0.6);
    g.beginPath(); g.moveTo(-6, 3); g.quadraticCurveTo(-7, -4, -2, -6); g.quadraticCurveTo(-1, -11 - Math.sin(f) * 2, 1, -13); g.quadraticCurveTo(3, -7, 4, -7); g.quadraticCurveTo(8, -3, 6, 3); g.quadraticCurveTo(0, 8, -6, 3); g.closePath();
    const gr = g.createLinearGradient(0, 6, 0, -13); gr.addColorStop(0, '#ffe14d'); gr.addColorStop(0.5, '#ff8a3d'); gr.addColorStop(1, '#d83a1a'); fo(g, gr, 1);
    ell(g, -1, 0, 0.8, 1.2, '#3a1a0a'); ell(g, 2.4, 0, 0.7, 1.1, '#3a1a0a');
  },
  frost(g, f) { // 氷の妖精
    glow(g, 0, 0, 12, '#59c8ff', 0.5);
    g.save(); g.rotate(f * 0.25); for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); pl(g, [-1.2, -4, 0, -10, 1.2, -4]); fo(g, rgba('#cfefff', 0.95), 0.6); } g.restore();
    ell(g, 0, 0, 5, 5, rad(g, '#eaf6ff', 0, 0, 5.6, 0.3, -0.2), 0.9);
    ell(g, -1.2, -0.4, 0.6, 0.9, '#1a3a5a'); ell(g, 1.6, -0.4, 0.55, 0.85, '#1a3a5a');
  },
  spark(g, f) { // 雷の玉
    glow(g, 0, 0, 13, '#ffe14d', 0.6);
    ell(g, 0, 0, 6, 6, rad(g, '#fff6c0', 0, 0, 6.6, 0.3, -0.2), 1);
    g.strokeStyle = '#ffe14d'; g.lineWidth = 1; g.lineJoin = 'miter';
    for (let i = 0; i < 3; i++) { const a = f * 0.9 + i * TAU / 3; g.beginPath(); g.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); g.lineTo(Math.cos(a + 0.2) * 9, Math.sin(a + 0.2) * 9); g.lineTo(Math.cos(a - 0.1) * 10, Math.sin(a - 0.1) * 10); g.lineTo(Math.cos(a + 0.15) * 13, Math.sin(a + 0.15) * 13); g.stroke(); }
    g.lineJoin = 'round';
    ell(g, -1.4, -0.4, 0.8, 1.1, '#3a2a0a'); ell(g, 1.8, -0.4, 0.7, 1, '#3a2a0a');
  },
  leaf(g, f) { // 風の葉の精
    glow(g, 0, 0, 12, '#5fe38f', 0.45);
    g.save(); g.rotate(Math.sin(f * 1.4) * 0.3);
    g.beginPath(); g.moveTo(-9, 2); g.quadraticCurveTo(-2, -10, 9, -3); g.quadraticCurveTo(2, 6, -9, 2); g.closePath(); fo(g, lin(g, '#7af0a8', -9, -6, 9, 4), 1);
    g.strokeStyle = rgba('#2f8a5a', 0.7); g.lineWidth = 0.6; g.beginPath(); g.moveTo(-9, 2); g.quadraticCurveTo(0, -2, 9, -3); g.stroke();
    g.restore();
    ell(g, 0.6, -1, 0.7, 1, '#1a3a2a'); ell(g, 3.2, -1.4, 0.6, 0.9, '#1a3a2a');
  },
  bat(g, f) { // 影の蝙蝠
    const w = [0, 0.6, 1, 0.6][f & 3];
    for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.rotate(-w * 0.5); pl(g, [3, -2, 8, -7, 11, -4, 14, -6, 13, 1, 9, 0, 6, 3]); fo(g, lin(g, '#3a1a4a', 0, -7, 0, 3), 0.9); g.restore(); }
    ell(g, 0, 0, 5, 4.6, rad(g, '#2a1a3a', 0, 0, 5.4), 1);
    pl(g, [-3, -3, -2, -7, -0.5, -3.6]); fo(g, '#2a1a3a', 0.8); pl(g, [3, -3, 2, -7, 0.5, -3.6]); fo(g, '#2a1a3a', 0.8);
    ell(g, -1.6, -0.4, 0.8, 0.7, '#ff3d6e'); ell(g, 1.6, -0.4, 0.8, 0.7, '#ff3d6e');
  },
  gear(g, f) { // 時の歯車
    glow(g, 0, 0, 12, '#ffcf3f', 0.4);
    g.save(); g.rotate(f * 0.4);
    g.beginPath(); for (let i = 0; i < 20; i++) { const a = i * TAU / 20, r = i % 2 ? 6.4 : 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
    fo(g, lin(g, '#c8a040', -8, -8, 8, 8, 0.35, -0.35), 1);
    g.restore();
    ell(g, 0, 0, 4.4, 4.4, rad(g, '#fff6dc', 0, 0, 5), 0.8);
    g.strokeStyle = '#2a1a3a'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(f) * 3.4, Math.sin(f) * 3.4); g.moveTo(0, 0); g.lineTo(0, -2.4); g.stroke();
  },
  voidEye(g, f) { // 虚無の眼
    glow(g, 0, 0, 14, '#ff1f3d', 0.45);
    g.save(); g.rotate(f * 0.3); for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); g.beginPath(); g.arc(0, 0, 9, 0.2, 1.6); g.strokeStyle = OUT; g.lineWidth = 2.6; g.stroke(); g.strokeStyle = '#e8e2d0'; g.lineWidth = 1.4; g.stroke(); } g.restore();
    ell(g, 0, 0, 5.4, 5.4, '#0a0810', 1);
    ell(g, 0, 0, 1.2, 4, '#ff1f3d');
  },
  skeleton(g, f) { // 骸骨の兵（緑の眼）
    const st = [0, 1, 0, -1][f & 3];
    g.strokeStyle = OUT; g.lineWidth = 3; g.beginPath(); g.moveTo(-2, 4); g.lineTo(-3 + st, 11); g.moveTo(2, 4); g.lineTo(3 - st, 11); g.stroke();
    g.strokeStyle = '#e8e2d0'; g.lineWidth = 1.6; g.stroke();
    pl(g, [-3.6, -3, 3.6, -3, 3, 4, -3, 4]); fo(g, '#e8e2d0', 1);
    g.strokeStyle = rgba('#000000', 0.5); g.lineWidth = 0.6; for (const y of [-1.4, 0.4, 2.2]) { g.beginPath(); g.moveTo(-2.6, y); g.lineTo(2.6, y); g.stroke(); }
    smooth(g, [-4.6, -7, -4.2, -11.6, 0, -13, 4.4, -11.6, 4.8, -7, 2.4, -4.4, -2.4, -4.4]); fo(g, rad(g, '#f4eee0', 0, -9, 5), 1);
    ell(g, -1.6, -8.4, 1.1, 1.3, '#0a0810'); ell(g, 1.9, -8.4, 1.1, 1.3, '#0a0810');
    glow(g, 1.9, -8.4, 2.4, '#7cff9a', 0.8);
    g.strokeStyle = OUT; g.lineWidth = 2.4; g.beginPath(); g.moveTo(3.6, -1); g.lineTo(9, -8); g.stroke(); g.strokeStyle = '#b8c0c8'; g.lineWidth = 1.2; g.stroke();
  },
  skeletonKing(g, f) { // ノワール：王冠と外套の骸骨騎士
    pl(g, [-5, -3, 5, -3, 7 + (f & 1), 11, -7 - (f & 1), 11]); fo(g, lin(g, '#120e1a', 0, -3, 0, 11), 1);
    SUMMON.skeleton(g, f);
    pl(g, [-3.6, -12, -3.8, -16, -2, -13.6, 0, -17, 2, -13.6, 3.8, -16, 3.6, -12]); fo(g, lin(g, '#e8e2d0', 0, -17, 0, -12), 0.8);
    ell(g, 0, -13.2, 0.7, 0.7, '#7cff9a');
  },
  boneHusk(g, f) { // ヴォイド・ゼロ：骨殻の虚兵
    SUMMON.skeleton(g, f);
    glow(g, 0, 0, 6, '#ff1f3d', 0.5);
    g.strokeStyle = '#ff1f3d'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -12); g.lineTo(0, -6); g.stroke();
  },
};

export function summonSprite(style, color, frame, flip, big) {
  const key = 'sm_' + style + '_' + (color || '') + '_' + (frame & 3) + (flip ? 'f' : '') + (big ? 'b' : '');
  return sprite(key, 52, 52, 26, 32, (g) => {
    if (flip) g.scale(-1, 1);
    const s = big ? 1.3 : 1;
    g.scale(s, s);
    (SUMMON[style] || SUMMON.puff)(g, frame & 3, color);
  });
}
void shade;
