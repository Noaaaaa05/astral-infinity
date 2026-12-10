// =============================================================
// アイコン生成
//   ・スキル（武器/パッシブ）アイコン：Canvas で描画し data URL をキャッシュ
//   ・UI アイコン：インライン SVG 文字列
// =============================================================
import { rgba, shade } from '../core/util.js';
import { drawWeaponShape } from './sprites.js';

const cache = new Map();
const TAU = Math.PI * 2;

function star(g, cx, cy, n, R, r, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const rr = i % 2 ? r : R;
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
}

const GLYPH = {
  sword: (g) => { g.save(); g.rotate(-0.78); g.translate(0, 14); drawWeaponShape(g, 'sword', '#ffffff', 1.05); g.restore(); },
  dagger: (g) => { g.save(); g.rotate(-0.78); g.translate(-6, 10); drawWeaponShape(g, 'dagger', '#ffffff', 1.0); g.restore(); g.save(); g.rotate(-0.4); g.translate(8, 10); drawWeaponShape(g, 'dagger', '#ffffff', 0.85); g.restore(); },
  bow: (g) => { g.save(); g.rotate(-0.6); g.translate(0, 0); drawWeaponShape(g, 'bow', '#ffffff', 1.1); g.restore(); },
  axe: (g) => { g.save(); g.rotate(-0.5); g.translate(0, 10); drawWeaponShape(g, 'axe', '#ffffff', 1.1); g.restore(); },
  spear: (g) => { g.save(); g.rotate(-0.78); g.translate(0, 16); drawWeaponShape(g, 'spear', '#ffffff', 0.85); g.restore(); },
  demonblade: (g) => { g.save(); g.rotate(-0.78); g.translate(0, 14); drawWeaponShape(g, 'greatsword', '#ff5a8a', 1.0); g.restore(); },
  orb: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(2, 2, 8, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-14, 14); g.lineTo(-4, 6); g.stroke(); g.beginPath(); g.moveTo(-12, 4); g.lineTo(-6, 2); g.stroke(); },
  star: (g) => { g.fillStyle = '#ffffff'; star(g, 0, 0, 5, 13, 5.5); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 17, 0.2, 2.2); g.stroke(); },
  starfall: (g) => { g.fillStyle = '#ffffff'; star(g, 4, 4, 5, 9, 4); g.fill(); star(g, -9, -8, 4, 5, 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-2, -4); g.lineTo(-14, -16); g.stroke(); },
  aura: (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.stroke(); g.setLineDash([4, 4]); g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.stroke(); g.setLineDash([]); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 3.5, 0, TAU); g.fill(); },
  bolt: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(4, -17); g.lineTo(-9, 2); g.lineTo(-1, 2); g.lineTo(-5, 17); g.lineTo(10, -4); g.lineTo(2, -4); g.closePath(); g.fill(); },
  meteor: (g) => { g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(-16, -16); g.lineTo(0, -2); g.lineTo(-4, 4); g.closePath(); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(4, 4, 8, 0, TAU); g.fill(); },
  ice: (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; for (let i = 0; i < 3; i++) { g.save(); g.rotate((i * Math.PI) / 3); g.beginPath(); g.moveTo(0, -15); g.lineTo(0, 15); g.moveTo(-4, -11); g.lineTo(0, -7); g.lineTo(4, -11); g.moveTo(-4, 11); g.lineTo(0, 7); g.lineTo(4, 11); g.stroke(); g.restore(); } },
  gravity: (g) => { g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 2.2; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 0, 9 + i * 4, i * 2.1, i * 2.1 + 3.4); g.stroke(); } },
  spirit: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, -2, 8, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(-10, -6, 7, 4, -0.5, 0, TAU); g.ellipse(10, -6, 7, 4, 0.5, 0, TAU); g.fill(); g.fillStyle = '#333'; g.fillRect(-4, -4, 2, 3); g.fillRect(2, -4, 2, 3); },
  skull: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, -3, 11, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(6, 10); g.lineTo(-6, 10); g.closePath(); g.fill(); g.fillStyle = '#222'; g.beginPath(); g.arc(-4.5, -2, 3, 0, TAU); g.arc(4.5, -2, 3, 0, TAU); g.fill(); g.fillRect(-1, 3, 2, 3); },
  fire: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -17); g.bezierCurveTo(10, -6, 13, 2, 10, 9); g.bezierCurveTo(7, 16, -7, 16, -10, 9); g.bezierCurveTo(-13, 2, -6, -2, -4, -8); g.bezierCurveTo(-2, -2, 2, -4, 0, -17); g.fill(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(0, 9, 4, 5, 0, 0, TAU); g.fill(); },
  wave: (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, 8, 6 + i * 5, 2.5 + i * 2, 0, Math.PI, TAU); g.stroke(); } g.fillStyle = '#fff'; g.fillRect(-2, -16, 4, 14); },
  p_might: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-10, 12); g.lineTo(-10, -2); g.quadraticCurveTo(-10, -14, 0, -14); g.quadraticCurveTo(10, -14, 10, -2); g.lineTo(10, 12); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 0); g.lineTo(2, 0); g.lineTo(2, 7); g.lineTo(-2, 7); g.lineTo(-2, 0); g.lineTo(-6, 0); g.closePath(); g.fill(); },
  p_haste: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-9, -15); g.lineTo(9, -15); g.lineTo(1, 0); g.lineTo(9, 15); g.lineTo(-9, 15); g.lineTo(-1, 0); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(-5, 12); g.lineTo(5, 12); g.lineTo(0, 5); g.closePath(); g.fill(); },
  p_area: (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.stroke(); star(g, 0, 0, 5, 12, 5); g.stroke(); },
  p_amount: (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 3.5; g.beginPath(); g.arc(-5, 0, 8, 0, TAU); g.stroke(); g.beginPath(); g.arc(5, 0, 8, 0, TAU); g.stroke(); },
  p_swift: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-8, -12); g.lineTo(2, -12); g.lineTo(2, 4); g.lineTo(12, 8); g.lineTo(12, 13); g.lineTo(-8, 13); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.moveTo(-8, -6); g.lineTo(-17, -12); g.lineTo(-14, -2); g.closePath(); g.fill(); },
  p_vitality: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, 14); g.bezierCurveTo(-18, 2, -12, -14, 0, -6); g.bezierCurveTo(12, -14, 18, 2, 0, 14); g.fill(); },
  p_regen: (g) => { g.fillStyle = '#ffffff'; g.fillRect(-4, -13, 8, 26); g.fillRect(-13, -4, 26, 8); },
  p_armor: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -15); g.lineTo(13, -9); g.quadraticCurveTo(13, 8, 0, 15); g.quadraticCurveTo(-13, 8, -13, -9); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-1.5, -11, 3, 22); },
  p_magnet: (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.beginPath(); g.arc(0, -1, 9, Math.PI, TAU); g.moveTo(-9, -1); g.lineTo(-9, 10); g.moveTo(9, -1); g.lineTo(9, 10); g.stroke(); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-12.5, 7, 7, 4); g.fillRect(5.5, 7, 7, 4); },
  p_crit: (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(0, -17); g.lineTo(0, -8); g.moveTo(0, 17); g.lineTo(0, 8); g.moveTo(-17, 0); g.lineTo(-8, 0); g.moveTo(17, 0); g.lineTo(8, 0); g.stroke(); },
  p_wisdom: (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(-8, -13, -15, -10); g.lineTo(-15, 11); g.quadraticCurveTo(-8, 8, 0, 13); g.quadraticCurveTo(8, 8, 15, 11); g.lineTo(15, -10); g.quadraticCurveTo(8, -13, 0, -8); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 13); g.stroke(); },
  p_luck: (g) => { g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * Math.PI) / 2 + Math.PI / 4); g.beginPath(); g.arc(0, -7, 6, 0, TAU); g.fill(); g.restore(); } g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(4, 10, 2, 17); g.stroke(); },
  p_duration: (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 2.8; g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(0, -9); g.lineTo(0, 0); g.lineTo(7, 4); g.stroke(); },
};

/** スキルアイコン（武器・パッシブ）。evolved で金枠。 */
export function skillIconURL(icon, color, size = 64, evolved = false) {
  const k = icon + color + size + (evolved ? 'e' : '');
  if (cache.has(k)) return cache.get(k);
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const s = size / 48;
  g.scale(s, s);
  const isP = icon.startsWith('p_');
  // 背景
  const bg = g.createLinearGradient(0, 0, 48, 48);
  bg.addColorStop(0, shade(color, isP ? -0.35 : -0.15));
  bg.addColorStop(1, shade(color, isP ? -0.75 : -0.6));
  g.fillStyle = bg;
  roundRect(g, 2, 2, 44, 44, isP ? 22 : 10); g.fill();
  const hl = g.createRadialGradient(18, 12, 2, 18, 12, 30);
  hl.addColorStop(0, 'rgba(255,255,255,0.35)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl; roundRect(g, 2, 2, 44, 44, isP ? 22 : 10); g.fill();
  g.lineWidth = evolved ? 3 : 1.6;
  g.strokeStyle = evolved ? '#ffd65a' : rgba('#ffffff', 0.45);
  roundRect(g, 2, 2, 44, 44, isP ? 22 : 10); g.stroke();
  // グリフ
  g.save(); g.translate(24, 24); g.scale(0.9, 0.9);
  g.shadowColor = rgba(color, 0.9); g.shadowBlur = 6;
  (GLYPH[icon] || GLYPH.orb)(g);
  g.restore();
  if (evolved) { g.fillStyle = '#ffd65a'; star(g, 40, 8, 5, 6, 2.6); g.fill(); }
  const url = c.toDataURL();
  cache.set(k, url);
  return url;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

// ---- UI 用 SVG ----
const P = {
  home: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  sword: '<path d="M14.5 3H21v6.5L10.5 20 8 17.5 3.5 22 2 20.5 6.5 16 4 13.5z"/>',
  chara: '<circle cx="12" cy="7.5" r="4.5"/><path d="M3.5 21c.6-4.6 4.2-7.5 8.5-7.5s7.9 2.9 8.5 7.5z"/>',
  equip: '<path d="M12 2 4 5v6c0 5.2 3.4 9.4 8 11 4.6-1.6 8-5.8 8-11V5z"/>',
  gacha: '<path d="M12 1.5l2.6 6.2 6.7.6-5.1 4.4 1.6 6.6L12 15.8l-5.8 3.5 1.6-6.6L2.7 8.3l6.7-.6z"/>',
  mission: '<path d="M6 2h12a1 1 0 0 1 1 1v18l-7-3.5L5 21V3a1 1 0 0 1 1-1z"/>',
  codex: '<path d="M4 3h7a2 2 0 0 1 2 2v16a2 2 0 0 0-2-2H4zM20 3h-5a2 2 0 0 0-2 2v16a2 2 0 0 1 2-2h5z"/>',
  shop: '<path d="M4 7h16l-1.4 12.2a2 2 0 0 1-2 1.8H7.4a2 2 0 0 1-2-1.8zM8.5 7V5.5a3.5 3.5 0 0 1 7 0V7" fill-rule="evenodd"/>',
  settings: '<path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.4-2.5 1a7.3 7.3 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.3 7.3 0 0 0-1.7 1l-2.5-1-2 3.4L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.4 2.5-1a7.3 7.3 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.3 7.3 0 0 0 1.7-1l2.5 1 2-3.4zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/>',
  lock: '<path d="M7 10V7a5 5 0 0 1 10 0v3h1.5a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1zm2.5 0h5V7a2.5 2.5 0 0 0-5 0z"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  back: '<path d="M15.5 3.5 7 12l8.5 8.5 1.8-1.8L10.6 12l6.7-6.7z"/>',
  close: '<path d="M6.4 4.6 12 10.2l5.6-5.6 1.8 1.8-5.6 5.6 5.6 5.6-1.8 1.8-5.6-5.6-5.6 5.6-1.8-1.8 5.6-5.6-5.6-5.6z"/>',
  dash: '<path d="M13 4l8 8-8 8-1.8-1.8 4.9-4.9H3v-2.6h13.1l-4.9-4.9z"/>',
  star: '<path d="M12 2l2.9 6.9 7.1.6-5.4 4.7 1.7 7.2L12 17.5l-6.3 3.9 1.7-7.2L2 9.5l7.1-.6z"/>',
  heart: '<path d="M12 21s-8.5-5.3-8.5-11.2A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 8.5 3.2C20.5 15.7 12 21 12 21z"/>',
  gift: '<path d="M3 9h18v4H3zM4.5 13h15v8h-15zM11 9h2v12h-2zM12 9c-2-3-6.5-4.5-6.5-1.6C5.5 9 9 9 12 9zm0 0c2-3 6.5-4.5 6.5-1.6C18.5 9 15 9 12 9z"/>',
  map: '<path d="M9 3 3 5.5v15.5l6-2.5 6 2.5 6-2.5V3l-6 2.5zm0 2.3 6 2.4v13l-6-2.4z"/>',
  trash: '<path d="M8 3h8l1 2h4v2H3V5h4zm-2.5 5h13l-1 13a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z"/>',
  auto: '<path d="M12 3a9 9 0 1 0 9 9h-2.5A6.5 6.5 0 1 1 12 5.5V9l5-4.5L12 0z"/>',
  up: '<path d="M12 3 4 11h5v10h6V11h5z"/>',
  info: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1.3 15h-2.6v-6.5h2.6zm-1.3-8a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/>',
  history: '<path d="M13 3a9 9 0 1 0 8.9 10.3h-2.5A6.5 6.5 0 1 1 13 5.5c1.8 0 3.4.7 4.6 1.9L15 10h7V3l-2.6 2.6A9 9 0 0 0 13 3zm-1 4v6l5 3 1-1.7-3.7-2.2V7z"/>',
  calendar: '<path d="M7 2h2v2h6V2h2v2h3a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3zM5 9v10h14V9z"/>',
  trophy: '<path d="M7 3h10v2h4v3a5 5 0 0 1-5 5h-.3A5 5 0 0 1 13 15.9V19h4v2H7v-2h4v-3.1A5 5 0 0 1 8.3 13H8a5 5 0 0 1-5-5V5h4zm0 4H5v1a3 3 0 0 0 2 2.8zm10 0v3.8A3 3 0 0 0 19 8V7z"/>',
};
export function icon(name, cls = '') {
  return '<svg class="ic ' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[name] || P.star) + '</svg>';
}

/** 通貨アイコン（小さな宝石など） */
const CUR = {
  diamond: '<svg class="cur" viewBox="0 0 24 24"><defs><linearGradient id="gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8fbff"/><stop offset=".5" stop-color="#36d0ff"/><stop offset="1" stop-color="#1a5fd6"/></linearGradient></defs><path d="M6 3h12l4 6-10 12L2 9z" fill="url(#gd)" stroke="#0b2a55" stroke-width="1"/><path d="M2 9h20M8 3l4 18M16 3l-4 18M6 3l2 6 4-6 4 6 2-6" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width=".8"/></svg>',
  gold: '<svg class="cur" viewBox="0 0 24 24"><defs><radialGradient id="gg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6c0"/><stop offset=".55" stop-color="#ffc93a"/><stop offset="1" stop-color="#b07800"/></radialGradient></defs><circle cx="12" cy="12" r="9.5" fill="url(#gg)" stroke="#6b4600" stroke-width="1"/><circle cx="12" cy="12" r="6.3" fill="none" stroke="#8a5a00" stroke-opacity=".6" stroke-width="1.2"/><path d="M12 7.5l1.3 3h3.2l-2.6 2 1 3.2-2.9-1.9-2.9 1.9 1-3.2-2.6-2h3.2z" fill="#fff3b0"/></svg>',
  stone: '<svg class="cur" viewBox="0 0 24 24"><defs><linearGradient id="gs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8ffd8"/><stop offset=".5" stop-color="#3ddc84"/><stop offset="1" stop-color="#147a42"/></linearGradient></defs><path d="M12 2l8 6-3 12H7L4 8z" fill="url(#gs)" stroke="#0b3a20" stroke-width="1"/><path d="M4 8h16M12 2v18M7 20l5-12 5 12" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".8"/></svg>',
  awaken: '<svg class="cur" viewBox="0 0 24 24"><defs><linearGradient id="ga" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe0ff"/><stop offset=".5" stop-color="#c05aff"/><stop offset="1" stop-color="#4a10a0"/></linearGradient></defs><path d="M12 1.5l3 7.5 7.5 3-7.5 3-3 7.5-3-7.5-7.5-3 7.5-3z" fill="url(#ga)" stroke="#2a0050" stroke-width="1"/><circle cx="12" cy="12" r="2.5" fill="#fff"/></svg>',
  summonPt: '<svg class="cur" viewBox="0 0 24 24"><defs><linearGradient id="gp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3d0"/><stop offset="1" stop-color="#e0a030"/></linearGradient></defs><circle cx="12" cy="12" r="9.5" fill="#2a1a40" stroke="url(#gp)" stroke-width="2"/><path d="M12 5l1.8 4.6 4.9.3-3.8 3.1 1.2 4.8L12 15.1l-4.1 2.7 1.2-4.8-3.8-3.1 4.9-.3z" fill="url(#gp)"/></svg>',
};
let curSeq = 0;
/** 通貨アイコン。グラデーション ID は呼び出しごとに一意にする（非表示要素内の重複 ID 参照で描画されなくなる問題の回避） */
export function curIcon(k) {
  const src = CUR[k] || CUR.gold;
  const n = 'c' + (++curSeq).toString(36);
  return src.replace(/id="(g[a-z])"/g, 'id="$1' + n + '"').replace(/url\(#(g[a-z])\)/g, 'url(#$1' + n + ')');
}
export const CUR_NAME = { diamond: 'ダイヤ', gold: 'ゴールド', stone: '強化石', awaken: '覚醒石', summonPt: '召喚の証' };
