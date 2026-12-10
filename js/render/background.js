// =============================================================
// 地面（チャンク単位でプロシージャル生成してキャッシュ）
//   ワールドを追加するときは THEMES にテーマを追加する。
// =============================================================
import { hash2 } from '../core/rng.js';
import { shade, rgba } from '../core/util.js';

export const CHUNK = 320;
const MAX_CHUNKS = 26;

export const THEMES = {
  forest: { base: '#24452a', base2: '#2d5532', dots: ['#3a6b3c', '#1d3a22', '#4a7a40'], deco: 'forest', fog: 'rgba(10,20,15,0.0)' },
  gold: { base: '#4a3d1c', base2: '#5a4a20', dots: ['#7a6528', '#3a2e12', '#a88a2a'], deco: 'gold', fog: 'rgba(0,0,0,0)' },
};

export class Ground {
  constructor() { this.cache = new Map(); this.scale = 1; this.theme = 'forest'; }
  setScale(s) { const q = Math.min(1.5, Math.max(0.5, Math.round(s * 4) / 4)); if (q !== this.scale) { this.scale = q; this.cache.clear(); } }
  setTheme(t) { if (t !== this.theme) { this.theme = t; this.cache.clear(); } }

  chunk(cx, cy) {
    const k = cx + ',' + cy;
    let c = this.cache.get(k);
    if (c) { this.cache.delete(k); this.cache.set(k, c); return c; }
    c = document.createElement('canvas');
    const px = Math.ceil(CHUNK * this.scale);
    c.width = px; c.height = px;
    const g = c.getContext('2d');
    g.scale(this.scale, this.scale);
    this.paint(g, cx, cy);
    this.cache.set(k, c);
    if (this.cache.size > MAX_CHUNKS) this.cache.delete(this.cache.keys().next().value);
    return c;
  }

  paint(g, cx, cy) {
    const th = THEMES[this.theme] || THEMES.forest;
    const seed = this.theme === 'gold' ? 7 : 1;
    const Rof = (ax, ay) => (i) => hash2(ax * 131 + i, ay * 71 - i * 3, seed);
    g.fillStyle = th.base; g.fillRect(0, 0, CHUNK, CHUNK);
    // 大きな色ムラ（隣接チャンクの分も描いて継ぎ目をなくす）
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const R = Rof(cx + dx, cy + dy);
        for (let i = 0; i < 6; i++) {
          const x = R(i) * CHUNK + dx * CHUNK, y = R(i + 50) * CHUNK + dy * CHUNK, r = 60 + R(i + 90) * 110;
          if (x + r < 0 || y + r < 0 || x - r > CHUNK || y - r > CHUNK) continue;
          const gr = g.createRadialGradient(x, y, 0, x, y, r);
          gr.addColorStop(0, rgba(i % 2 ? th.base2 : shade(th.base, -0.15), 0.7)); gr.addColorStop(1, rgba(th.base, 0));
          g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
      }
    }
    const R = Rof(cx, cy);
    // 草・粒
    for (let i = 0; i < 160; i++) {
      const x = R(i + 200) * CHUNK, y = R(i + 400) * CHUNK;
      g.fillStyle = th.dots[i % th.dots.length];
      if (i % 3 === 0) { g.fillRect(x, y, 1.5, 4); g.fillRect(x + 2, y + 1, 1.5, 3); }
      else g.fillRect(x, y, 2, 2);
    }
    // 小道：行ごとに連続した道（左右のチャンクと端点を共有）
    if (hash2(0, cy * 17, seed + 3) < 0.22) {
      const edgeY = (ex) => CHUNK * (0.25 + 0.5 * hash2(ex * 7, cy * 13, seed + 5));
      const yl = edgeY(cx), yr = edgeY(cx + 1);
      g.strokeStyle = rgba(this.theme === 'gold' ? '#c8a050' : '#6b5a3a', 0.35); g.lineWidth = 26; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-2, yl); g.bezierCurveTo(CHUNK * 0.35, yl, CHUNK * 0.65, yr, CHUNK + 2, yr); g.stroke();
      g.strokeStyle = rgba('#000000', 0.08); g.lineWidth = 30; g.stroke();
    }
    // 装飾（隣接チャンクの装飾もはみ出し分を描き、Y 順に重ねる）
    const list = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const Rn = Rof(cx + dx, cy + dy);
        const n = 5 + Math.floor(Rn(700) * 6);
        for (let i = 0; i < n; i++) {
          const x = Rn(i + 800) * CHUNK + dx * CHUNK, y = Rn(i + 900) * CHUNK + dy * CHUNK;
          if (x < -60 || x > CHUNK + 60 || y < -20 || y > CHUNK + 80) continue;
          list.push([x, y, Rn(i + 1000), Rn(i + 1100)]);
        }
      }
    }
    list.sort((a, b) => a[1] - b[1]);
    for (const [x, y, t, v] of list) {
      if (th.deco === 'gold') this.decoGold(g, x, y, t, v);
      else this.decoForest(g, x, y, t, v);
    }
  }

  decoForest(g, x, y, t, v) {
    if (t < 0.32) { // 花
      const cols = ['#ff8ac8', '#ffe14d', '#ffffff', '#9fb0ff'];
      for (let k = 0; k < 4; k++) {
        const fx = x + Math.cos(k * 1.7 + v * 6) * 10, fy = y + Math.sin(k * 2.3 + v * 6) * 8;
        g.fillStyle = cols[(k + Math.floor(v * 4)) % 4]; g.beginPath(); g.arc(fx, fy, 2.2, 0, 6.3); g.fill();
        g.fillStyle = '#ffe14d'; g.beginPath(); g.arc(fx, fy, 0.8, 0, 6.3); g.fill();
      }
    } else if (t < 0.5) { // 石
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x + 2, y + 4, 10, 4, 0, 0, 6.3); g.fill();
      g.fillStyle = '#6b7280'; g.beginPath(); g.ellipse(x, y, 9 + v * 4, 6 + v * 2, v, 0, 6.3); g.fill();
      g.fillStyle = '#8a92a0'; g.beginPath(); g.ellipse(x - 2, y - 2, 4, 2.5, v, 0, 6.3); g.fill();
    } else if (t < 0.62) { // キノコ
      g.fillStyle = '#e8dcc0'; g.fillRect(x - 1.5, y - 4, 3, 6);
      g.fillStyle = v < 0.5 ? '#d84a4a' : '#c08a3a'; g.beginPath(); g.ellipse(x, y - 4, 5, 3.5, 0, Math.PI, 0); g.fill();
    } else if (t < 0.72) { // 切り株
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 3, y + 6, 15, 5, 0, 0, 6.3); g.fill();
      g.fillStyle = '#5a3a1f'; g.fillRect(x - 11, y - 6, 22, 12);
      g.fillStyle = '#a07a4a'; g.beginPath(); g.ellipse(x, y - 6, 11, 4.5, 0, 0, 6.3); g.fill();
      g.strokeStyle = '#6b4a2a'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(x, y - 6, 6, 2.4, 0, 0, 6.3); g.stroke();
    } else if (t < 0.92) { // 木
      const s = 0.8 + v * 0.6;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 6, y + 4, 26 * s, 9 * s, 0, 0, 6.3); g.fill();
      g.fillStyle = '#4a2f1a'; g.fillRect(x - 4 * s, y - 16 * s, 8 * s, 20 * s);
      const cols = ['#1f4a25', '#2a6b30', '#3a8a3a'];
      for (let k = 0; k < 3; k++) {
        g.fillStyle = cols[k];
        g.beginPath(); g.arc(x + (k - 1) * 3 * s, y - (22 + k * 8) * s, (18 - k * 4) * s, 0, 6.3); g.fill();
      }
      g.fillStyle = 'rgba(255,255,200,0.12)'; g.beginPath(); g.arc(x - 5 * s, y - 34 * s, 6 * s, 0, 6.3); g.fill();
    } else { // 古代の石柱
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 4, y + 4, 14, 5, 0, 0, 6.3); g.fill();
      g.fillStyle = '#8a8a9a'; g.fillRect(x - 8, y - 30, 16, 32);
      g.fillStyle = '#a8a8b8'; g.fillRect(x - 10, y - 34, 20, 6);
      g.fillStyle = 'rgba(120,255,200,0.5)'; g.fillRect(x - 2, y - 22, 4, 4);
      g.fillStyle = '#3a6b3c'; g.fillRect(x - 8, y - 4, 10, 4);
    }
  }

  decoGold(g, x, y, t, v) {
    if (t < 0.4) { // 金貨の山
      for (let k = 0; k < 6; k++) {
        const fx = x + Math.cos(k * 2.1 + v * 5) * 8, fy = y + Math.sin(k * 1.3 + v * 5) * 5;
        g.fillStyle = '#d8a01a'; g.beginPath(); g.ellipse(fx, fy, 4, 2.6, 0, 0, 6.3); g.fill();
        g.fillStyle = '#fff0a0'; g.beginPath(); g.ellipse(fx - 1, fy - 0.8, 1.6, 0.9, 0, 0, 6.3); g.fill();
      }
    } else if (t < 0.7) { // 金の木
      const s = 0.8 + v * 0.5;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 6, y + 4, 24 * s, 8 * s, 0, 0, 6.3); g.fill();
      g.fillStyle = '#5a3a1a'; g.fillRect(x - 4 * s, y - 16 * s, 8 * s, 20 * s);
      ['#a87a1a', '#d8a83a', '#ffd34f'].forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.arc(x + (k - 1) * 3 * s, y - (22 + k * 8) * s, (18 - k * 4) * s, 0, 6.3); g.fill(); });
    } else { // 宝石
      g.fillStyle = ['#ff3d6e', '#3df5ff', '#b47cff'][Math.floor(v * 3)];
      g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 5, y); g.lineTo(x, y + 7); g.lineTo(x - 5, y); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x - 1, y - 4, 2, 3);
    }
  }

  /** カメラ範囲のチャンクを描画（呼び出し時はワールド座標変換済み） */
  draw(g, camX, camY, viewW, viewH) {
    const x0 = Math.floor((camX - viewW / 2) / CHUNK), x1 = Math.floor((camX + viewW / 2) / CHUNK);
    const y0 = Math.floor((camY - viewH / 2) / CHUNK), y1 = Math.floor((camY + viewH / 2) / CHUNK);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        g.drawImage(this.chunk(cx, cy), cx * CHUNK, cy * CHUNK, CHUNK + 0.6, CHUNK + 0.6);
      }
    }
  }
}
