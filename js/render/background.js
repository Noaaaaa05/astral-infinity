// =============================================================
// 戦闘フィールドの地面（チャンク単位でプロシージャル生成してキャッシュ）
//   テーマ定義は data/themes.js。世界を追加するときはそちらにテーマを足す。
//   提供素材の地面テクスチャ（ground/{ワールドID}）があれば、それを繰り返し敷き詰め、
//   明るさのムラ・地面の装飾（草・花・水たまり）・暗幕（明るい世界を暗く）を重ねる。
//   素材が無い・素材を使わない設定のときは、従来どおり手続き描画（川・遺跡・木々）になる。
//   川・遺跡・配置物はワールド座標の関数で決まるので、チャンクの継ぎ目でも途切れない。
// =============================================================
import { hash2 } from '../core/rng.js';
import { shade, rgba } from '../core/util.js';
import { themeOf, themeIdOf, THEMES } from '../data/themes.js';
import { assetImage, assetEntry, assetCanvas, onAssetsChanged } from './assets.js';
import { chunkProps } from './field.js';

export { THEMES };
export const CHUNK = 320;
const MAX_CHUNKS = 30;
const TAU = Math.PI * 2;

// 装飾の種類 → 差し替え用画像パーツ
/** 地面テクスチャ 1 枚がワールド座標で占める大きさ（素材 266px → 177：拡大率 1.5 でちょうど等倍） */
const GROUND_TILE = 177;

// ---- 川（ワールド座標の関数） ----
function riverOn(k, seed) { return hash2(k, 1, seed + 41) < 0.8; }
function riverX(k, every, y) { return k * every + every * 0.5 + Math.sin(y / 260 + k * 1.7) * 110 + Math.sin(y / 97 + k * 3.1) * 30; }
function riverW(k, seed) { return 54 + hash2(k, 3, seed + 43) * 34; }

const weightCache = new Map();
function decoTable(th) {
  let t = weightCache.get(th);
  if (t) return t;
  let sum = 0;
  t = [];
  for (const [k, w] of Object.entries(th.deco)) { sum += w; t.push([k, sum]); }
  for (const e of t) e[1] /= sum;
  weightCache.set(th, t);
  return t;
}
function pick(table, r) { for (const [k, c] of table) if (r < c) return k; return table[table.length - 1][0]; }

export class Ground {
  constructor() {
    this.cache = new Map(); this.scale = 1; this.theme = 'forest';
    this.art = null;
    onAssetsChanged((key) => { if (!key || String(key).startsWith('ground/') || (this.textured && String(key).startsWith('prop/'))) this.cache.clear(); });
  }
  /** 提供素材の地面・配置物の設定（data/worldArt.js の fieldArtOf） */
  setArt(art) { if (art && (!this.art || art.key !== this.art.key)) { this.art = art; this.cache.clear(); } }
  /** 素材の地面が使えるか（読み込み済み） */
  groundImage() { return this.art ? assetImage('ground', this.art.world) : null; }
  setScale(s) { const q = Math.min(1.5, Math.max(0.5, Math.round(s * 4) / 4)); if (q !== this.scale) { this.scale = q; this.cache.clear(); } }
  setTheme(t) { const id = themeIdOf(t); if (id !== this.theme) { this.theme = id; this.cache.clear(); } }

  chunk(cx, cy) {
    const k = cx + ',' + cy;
    let c = this.cache.get(k);
    if (c) { this.cache.delete(k); this.cache.set(k, c); return c; }
    c = document.createElement('canvas');
    const px = Math.ceil(CHUNK * this.scale);
    c.width = px; c.height = px;
    const g = c.getContext('2d');
    g.scale(this.scale, this.scale);
    g.lineJoin = 'round'; g.lineCap = 'round';
    this.paint(g, cx, cy);
    this.cache.set(k, c);
    if (this.cache.size > MAX_CHUNKS) this.cache.delete(this.cache.keys().next().value);
    return c;
  }

  riverNear(wx, wy, th) {
    const ev = th.river.every;
    const k0 = Math.floor((wx - 300) / ev) - 1, k1 = Math.floor((wx + 300) / ev);
    let best = null;
    for (let k = k0; k <= k1; k++) {
      if (!riverOn(k, this.seed)) continue;
      const d = Math.abs(wx - riverX(k, ev, wy)), w = riverW(k, this.seed);
      if (!best || d - w / 2 < best.d - best.w / 2) best = { d, w };
    }
    return best;
  }

  paint(g, cx, cy) {
    const gimg = this.groundImage();
    this.textured = !!gimg;
    if (gimg) { this.paintTextured(g, cx, cy, gimg); return; }
    const th = themeOf(this.theme);
    const seed = this.seed = Object.keys(THEMES).indexOf(this.theme) * 7 + 1;
    const X0 = cx * CHUNK, Y0 = cy * CHUNK;
    const Rof = (ax, ay) => (i) => hash2(ax * 131 + i, ay * 71 - i * 3, seed);
    const R = Rof(cx, cy);

    // ---- 地面のベース ----
    {
      g.fillStyle = th.base; g.fillRect(0, 0, CHUNK, CHUNK);
      // 大きな色ムラ（隣接チャンクの分も描いて継ぎ目をなくす）
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const Rn = Rof(cx + dx, cy + dy);
          for (let i = 0; i < 7; i++) {
            const x = Rn(i) * CHUNK + dx * CHUNK, y = Rn(i + 50) * CHUNK + dy * CHUNK, r = 60 + Rn(i + 90) * 120;
            if (x + r < 0 || y + r < 0 || x - r > CHUNK || y - r > CHUNK) continue;
            const col = i % 3 === 0 ? th.dark : i % 3 === 1 ? th.base2 : shade(th.base2, 0.08);
            const gr = g.createRadialGradient(x, y, 0, x, y, r);
            gr.addColorStop(0, rgba(col, 0.75)); gr.addColorStop(1, rgba(col, 0));
            g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
          }
        }
      }
    }

    // ---- 小道（行ごとに連続、左右のチャンクと端点を共有） ----
    if (hash2(0, cy * 17, seed + 3) < 0.2) {
      const edgeY = (ex) => CHUNK * (0.25 + 0.5 * hash2(ex * 7, cy * 13, seed + 5));
      const yl = edgeY(cx), yr = edgeY(cx + 1);
      g.beginPath(); g.moveTo(-2, yl); g.bezierCurveTo(CHUNK * 0.35, yl, CHUNK * 0.65, yr, CHUNK + 2, yr);
      g.strokeStyle = rgba('#000000', 0.1); g.lineWidth = 34; g.stroke();
      g.strokeStyle = rgba(th.path, 0.55); g.lineWidth = 28; g.stroke();
      g.strokeStyle = rgba(shade(th.path, 0.2), 0.35); g.lineWidth = 12; g.stroke();
      for (let i = 0; i < 14; i++) { // 小石
        const t = R(i + 1500), x = t * CHUNK, y = yl + (yr - yl) * (3 * t * t - 2 * t * t * t) + (R(i + 1520) - 0.5) * 22;
        g.fillStyle = rgba(shade(th.path, -0.3), 0.5); g.beginPath(); g.ellipse(x, y, 2 + R(i + 1540) * 2, 1.4, 0, 0, TAU); g.fill();
      }
    }

    // ---- 遺跡の石畳（隣接チャンクの遺跡もはみ出し分を描く） ----
    const ruins = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const rcx = cx + dx, rcy = cy + dy;
        if (Math.abs(rcx) + Math.abs(rcy) <= 1) continue; // 開始地点付近は広く空けておく
        if (hash2(rcx * 7, rcy * 13, seed + 11) >= th.ruinChance) continue;
        const Rr = Rof(rcx, rcy);
        const wx = rcx * CHUNK + CHUNK * (0.3 + 0.4 * Rr(2001)), wy = rcy * CHUNK + CHUNK * (0.3 + 0.4 * Rr(2002));
        const near = this.riverNear(wx, wy, th);
        if (near && near.d < near.w / 2 + 110) continue;
        ruins.push({ x: wx - X0, y: wy - Y0, R: Rr });
      }
    }
    for (const r of ruins) this.ruinFloor(g, r.x, r.y, r.R, th);

    // ---- 川 ----
    this.paintRivers(g, X0, Y0, th);

    // ---- 草・粒 ----
    {
      g.lineWidth = 1.1;
      for (let i = 0; i < 190; i++) {
        const x = R(i + 200) * CHUNK, y = R(i + 400) * CHUNK;
        const col = th.blades[i % th.blades.length];
        if (i % 3 === 0) { // 草むら
          const h = 3 + R(i + 600) * 4;
          g.strokeStyle = col; g.beginPath();
          g.moveTo(x, y); g.quadraticCurveTo(x - 1, y - h * 0.6, x - 2.5, y - h);
          g.moveTo(x + 1, y); g.quadraticCurveTo(x + 1, y - h * 0.7, x + 1.5, y - h * 1.2);
          g.moveTo(x + 2, y); g.quadraticCurveTo(x + 3, y - h * 0.5, x + 4.5, y - h * 0.8);
          g.stroke();
        } else { g.fillStyle = rgba(col, 0.7); g.fillRect(x, y, 1.6, 1.6); }
      }
    }

    // ---- 装飾（隣接チャンクの装飾もはみ出し分を描き、Y 順に重ねる） ----
    const list = [];
    const table = decoTable(th);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const Rn = Rof(cx + dx, cy + dy);
        const n = 5 + Math.floor(Rn(700) * 6);
        for (let i = 0; i < n; i++) {
          const x = Rn(i + 800) * CHUNK + dx * CHUNK, y = Rn(i + 900) * CHUNK + dy * CHUNK;
          if (x < -70 || x > CHUNK + 70 || y < -20 || y > CHUNK + 110) continue;
          const wx = x + X0, wy = y + Y0;
          if (Math.abs(wx) < 70 && Math.abs(wy) < 70) continue; // 開始地点
          let kind = pick(table, Rn(i + 1000));
          const near = this.riverNear(wx, wy, th);
          if (near && near.d < near.w / 2 + 10) continue;
          if (near && near.d < near.w / 2 + 30) kind = th.river.kind === 'water' ? 'reed' : 'rock';
          if (ruins.some((r) => Math.abs(r.x - x) < 70 && Math.abs(r.y - y) < 60)) continue;
          list.push([x, y, kind, Rn(i + 1100)]);
        }
      }
    }
    for (const r of ruins) for (const [px, py, broken] of [[-58, -44, 0], [58, -44, 1], [-58, 46, 2], [58, 46, 3]]) list.push([r.x + px, r.y + py, 'ruinpillar', r.R(2100 + broken)]);
    list.sort((a, b) => a[1] - b[1]);
    for (const [x, y, kind, v] of list) (DECO_DRAW[kind] || DECO_DRAW.rock)(g, x, y, v, th);
  }

  /** テクスチャをずらして円形にぼかした重ね貼り用パッチ（4 種。テクスチャ・拡大率ごとに 1 回だけ作る） */
  patches(img) {
    if (this.patchFor === img && this.patchScale === this.scale) return this.patchList;
    const T = GROUND_TILE, r = T * 0.55, px = Math.ceil(r * 2 * this.scale);
    const list = [];
    for (let i = 0; i < 4; i++) {
      const c = document.createElement('canvas'); c.width = px; c.height = px;
      const g = c.getContext('2d');
      g.scale(this.scale, this.scale);
      g.imageSmoothingEnabled = this.scale * T < img.naturalWidth;
      const ox = -T * (0.13 + i * 0.29), oy = -T * (0.41 + i * 0.23);
      for (let x = ox; x < r * 2; x += T) for (let y = oy; y < r * 2; y += T) g.drawImage(img, x, y, T + 0.4, T + 0.4);
      g.globalCompositeOperation = 'destination-in';
      const gr = g.createRadialGradient(r, r, r * 0.35, r, r, r);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
      list.push({ c, r });
    }
    this.patchFor = img; this.patchScale = this.scale; this.patchList = list;
    return list;
  }

  /** 提供素材の地面テクスチャで 1 区画を描く */
  paintTextured(g, cx, cy, img) {
    const art = this.art;
    const X0 = cx * CHUNK, Y0 = cy * CHUNK;
    const T = GROUND_TILE;
    // 地面：ワールド原点に揃えて敷き詰める（拡大時は補間しない＝ドットを保つ）
    g.imageSmoothingEnabled = this.scale * T < img.naturalWidth;
    const ox = -(((X0 % T) + T) % T), oy = -(((Y0 % T) + T) % T);
    for (let x = ox; x < CHUNK; x += T) for (let y = oy; y < CHUNK; y += T) g.drawImage(img, x, y, T + 0.4, T + 0.4);
    g.imageSmoothingEnabled = true;
    // 繰り返し模様を崩す：同じテクスチャをずらした「パッチ」を、ふちをぼかして所々に重ねる（隣の区画の分も描いて継ぎ目をなくす）
    const seed = art.world * 13 + 5;
    const patches = this.patches(img);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let i = 0; i < 3; i++) {
          const Rn = (k) => hash2((cx + dx) * 131 + i * 17 + k, (cy + dy) * 71 - i * 5 + k * 3, seed);
          const P = patches[Math.floor(Rn(7) * patches.length)];
          const x = Rn(1) * CHUNK + dx * CHUNK, y = Rn(2) * CHUNK + dy * CHUNK, r = P.r;
          if (x + r < 0 || y + r < 0 || x - r > CHUNK || y - r > CHUNK) continue;
          g.drawImage(P.c, x - r, y - r, r * 2, r * 2);
        }
        // 明るさのムラ
        for (let i = 0; i < 3; i++) {
          const Rn = (k) => hash2((cx + dx) * 131 + i * 23 + k + 400, (cy + dy) * 71 - i * 7 + k * 3, seed);
          const x = Rn(1) * CHUNK + dx * CHUNK, y = Rn(2) * CHUNK + dy * CHUNK, r = 90 + Rn(3) * 150;
          if (x + r < 0 || y + r < 0 || x - r > CHUNK || y - r > CHUNK) continue;
          const dark = Rn(4) < 0.65;
          const gr = g.createRadialGradient(x, y, 0, x, y, r);
          gr.addColorStop(0, dark ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,230,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
      }
    }
    // 彩度を少し落とす（キャラ・敵・エフェクトを目立たせる）
    g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,128,128,0.28)'; g.fillRect(0, 0, CHUNK, CHUNK);
    g.globalCompositeOperation = 'source-over';
    // 地面の装飾（草・花・水たまり…）：隣の区画からはみ出す分も描く
    const items = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const p of chunkProps(art, cx + dx, cy + dy, 'flat')) items.push(p);
    items.sort((a, b) => a.y - b.y);
    for (const p of items) {
      const lx = p.x - X0, ly = p.y - Y0;
      if (lx < -p.size || lx > CHUNK + p.size || ly < -10 || ly > CHUNK + p.size) continue;
      const e = assetEntry('prop', p.name);
      if (!e) continue;
      const ar = e.w / e.h;
      const w = ar >= 1 ? p.size : p.size * ar, h = ar >= 1 ? p.size / ar : p.size;
      const c = assetCanvas('prop', p.name, Math.max(4, Math.round(h * this.scale)));
      if (!c) continue;
      g.globalAlpha = 0.95;
      if (p.flip) { g.save(); g.translate(lx, 0); g.scale(-1, 1); g.drawImage(c, -w / 2, ly - h, w, h); g.restore(); }
      else g.drawImage(c, lx - w / 2, ly - h, w, h);
      g.globalAlpha = 1;
    }
    // 色味と暗幕（明るい世界でもキャラ・敵・予兆が見えるように）
    if (art.tint) { g.fillStyle = rgba(art.tint[0], art.tint[1]); g.fillRect(0, 0, CHUNK, CHUNK); }
    const ge = assetEntry('ground', art.world);
    const dim = Math.max(0.14, (ge && ge.dim) || 0) + 0.08;
    g.fillStyle = 'rgba(8,6,16,' + dim.toFixed(3) + ')'; g.fillRect(0, 0, CHUNK, CHUNK);
  }

  ruinFloor(g, x, y, R, th) {
    const T = 24, cols = 5, rows = 4;
    const stone = th === THEMES.heaven ? '#f4f0e4' : th === THEMES.cosmos ? '#3a3a6a' : th === THEMES.inferno ? '#4a3430' : '#8c8a80';
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(x, y + 4, cols * T * 0.62, rows * T * 0.66, 0, 0, TAU); g.fill();
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const v = R(2200 + i * 7 + j);
        if (v < 0.18) continue;
        const tx = x + (i - cols / 2) * T + 1, ty = y + (j - rows / 2) * T + 1;
        const c = shade(stone, (v - 0.5) * 0.25);
        g.fillStyle = c; g.fillRect(tx, ty, T - 2, T - 2);
        g.fillStyle = rgba('#ffffff', 0.12); g.fillRect(tx, ty, T - 2, 2);
        g.fillStyle = rgba('#000000', 0.18); g.fillRect(tx, ty + T - 4, T - 2, 2);
        if (v > 0.82) { g.strokeStyle = rgba('#000000', 0.35); g.lineWidth = 0.8; g.beginPath(); g.moveTo(tx + 3, ty + 4); g.lineTo(tx + 10, ty + 11); g.lineTo(tx + 8, ty + 18); g.stroke(); }
        if (v < 0.32 && th === THEMES.forest) { g.fillStyle = rgba('#4a8a3a', 0.6); g.beginPath(); g.ellipse(tx + 6, ty + T - 6, 7, 4, 0, 0, TAU); g.fill(); }
      }
    }
    // 中央の古代紋章
    g.strokeStyle = rgba('#7affd8', 0.35); g.lineWidth = 1.4;
    g.beginPath(); g.arc(x, y, 20, 0, TAU); g.stroke();
    g.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * TAU * 2 / 5 - Math.PI / 2; g.lineTo(x + Math.cos(a) * 17, y + Math.sin(a) * 17); } g.stroke();
  }

  paintRivers(g, X0, Y0, th) {
    const rv = th.river, ev = rv.every;
    const k0 = Math.floor((X0 - 400) / ev) - 1, k1 = Math.floor((X0 + CHUNK + 400) / ev);
    for (let k = k0; k <= k1; k++) {
      if (!riverOn(k, this.seed)) continue;
      const base = k * ev + ev * 0.5;
      if (base + 200 < X0 - 60 || base - 200 > X0 + CHUNK + 60) continue;
      const w = riverW(k, this.seed);
      const pts = [];
      for (let y = Y0 - 48; y <= Y0 + CHUNK + 48; y += 12) pts.push([riverX(k, ev, y) - X0, y - Y0]);
      const band = (half) => {
        g.beginPath();
        for (let i = 0; i < pts.length; i++) g.lineTo(pts[i][0] - half, pts[i][1]);
        for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0] + half, pts[i][1]);
        g.closePath();
      };
      // 岸
      band(w / 2 + 10); g.fillStyle = rv.bank; g.fill();
      band(w / 2 + 4); g.fillStyle = shade(rv.bank, -0.2); g.fill();
      // 水面
      band(w / 2); g.fillStyle = rv.deep; g.fill();
      band(w * 0.32); g.fillStyle = rgba(rv.water, 0.85); g.fill();
      if (rv.kind === 'lava') { band(w * 0.12); g.fillStyle = rgba('#ffe070', 0.8); g.fill(); }
      // 波・ひび・星
      for (let i = 0; i < pts.length; i++) {
        const wy = pts[i][1] + Y0, h = hash2(k, Math.floor(wy), this.seed + 47);
        if (h > 0.45) continue;
        const x = pts[i][0] + (h / 0.45 - 0.5) * w * 0.7, y = pts[i][1];
        if (rv.kind === 'ice') { g.strokeStyle = rgba('#ffffff', 0.7); g.lineWidth = 1; g.beginPath(); g.moveTo(x - 8, y - 4); g.lineTo(x, y); g.lineTo(x + 6, y - 6); g.stroke(); }
        else if (rv.kind === 'void') { g.fillStyle = rgba('#ffffff', 0.8); g.fillRect(x, y, 1.6, 1.6); }
        else { g.strokeStyle = rgba(rv.foam, rv.kind === 'lava' ? 0.6 : 0.45); g.lineWidth = 1.3; g.beginPath(); g.arc(x, y, 5 + h * 8, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
      }
      // 飛び石（流れを渡れるように見える場所）
      const j0 = Math.floor((Y0 - 60) / 380), j1 = Math.floor((Y0 + CHUNK + 60) / 380);
      for (let j = j0; j <= j1; j++) {
        if (hash2(k, j, this.seed + 53) > 0.4 || rv.kind === 'lava') continue;
        const wy = j * 380 + 190, cxr = riverX(k, ev, wy) - X0, yy = wy - Y0;
        for (let s = 0; s < 4; s++) {
          const sx = cxr + (s - 1.5) * (w / 4.2), sy = yy + (s % 2 ? 3 : -3);
          g.fillStyle = rgba('#000000', 0.25); g.beginPath(); g.ellipse(sx + 1.5, sy + 2.5, 8, 4.5, 0, 0, TAU); g.fill();
          g.fillStyle = rv.kind === 'ice' ? '#e8f4ff' : '#8a8a90'; g.beginPath(); g.ellipse(sx, sy, 8, 5, 0, 0, TAU); g.fill();
          g.fillStyle = rgba('#ffffff', 0.35); g.beginPath(); g.ellipse(sx - 2, sy - 1.5, 4, 2, 0, 0, TAU); g.fill();
        }
      }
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

// ------------------------------------------------------------
// 装飾の手続き描画（x, y は接地点、v は 0..1 の乱数）
// ------------------------------------------------------------
function shadowAt(g, x, y, rx, ry, a = 0.28) { g.fillStyle = 'rgba(0,0,0,' + a + ')'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }
function blob(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function canopy(g, x, y, s, cols) {
  const parts = [[-14, -36, 15], [13, -38, 14], [0, -52, 17], [-7, -28, 13], [9, -26, 12], [-2, -40, 15]];
  for (const [px, py, r] of parts) blob(g, x + px * s, y + (py + 3) * s, r * s, cols[0]);
  for (const [px, py, r] of parts) blob(g, x + px * s, y + py * s, r * 0.92 * s, cols[1]);
  for (const [px, py, r] of parts) blob(g, x + (px - 3) * s, y + (py - 4) * s, r * 0.55 * s, cols[2]);
  for (const [px, py, r] of parts.slice(0, 3)) blob(g, x + (px - 5) * s, y + (py - 7) * s, r * 0.22 * s, cols[3]);
}
function trunk(g, x, y, s, col) {
  g.fillStyle = col; g.beginPath();
  g.moveTo(x - 8 * s, y + 1); g.quadraticCurveTo(x - 4 * s, y - 4 * s, x - 4 * s, y - 26 * s); g.lineTo(x + 4 * s, y - 26 * s); g.quadraticCurveTo(x + 4 * s, y - 4 * s, x + 8 * s, y + 1); g.closePath(); g.fill();
  g.fillStyle = rgba('#000000', 0.25); g.fillRect(x + 1 * s, y - 26 * s, 3 * s, 26 * s);
}
const DECO_DRAW = {
  tree(g, x, y, v) {
    const s = 0.85 + v * 0.55;
    shadowAt(g, x + 10 * s, y + 1, 30 * s, 9 * s);
    trunk(g, x, y, s, '#5a3a22');
    const hue = v < 0.15 ? ['#4a3a12', '#7a6a1a', '#b8a02a', '#e8d070'] : ['#1b4223', '#2c6a33', '#4c9a48', '#88d070'];
    canopy(g, x, y - 4 * s, s, hue);
  },
  goldtree(g, x, y, v) {
    const s = 0.85 + v * 0.45;
    shadowAt(g, x + 10 * s, y + 1, 28 * s, 9 * s);
    trunk(g, x, y, s, '#5a3a1a');
    canopy(g, x, y - 4 * s, s, ['#8a5a10', '#c8941a', '#ffd34f', '#fff6c0']);
  },
  snowpine(g, x, y, v) {
    const s = 0.8 + v * 0.5;
    shadowAt(g, x + 8 * s, y + 1, 22 * s, 7 * s, 0.18);
    g.fillStyle = '#4a3020'; g.fillRect(x - 3 * s, y - 12 * s, 6 * s, 13 * s);
    for (let i = 0; i < 4; i++) {
      const yy = y - (12 + i * 13) * s, hw = (24 - i * 5) * s;
      g.fillStyle = '#2a5a4a'; g.beginPath(); g.moveTo(x - hw, yy); g.lineTo(x, yy - 20 * s); g.lineTo(x + hw, yy); g.closePath(); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x - hw * 0.7, yy - 5 * s); g.lineTo(x, yy - 20 * s); g.lineTo(x + hw * 0.5, yy - 7 * s); g.quadraticCurveTo(x, yy - 9 * s, x - hw * 0.7, yy - 5 * s); g.fill();
    }
  },
  deadtree(g, x, y, v) {
    const s = 0.8 + v * 0.5;
    shadowAt(g, x + 8 * s, y + 1, 20 * s, 6 * s);
    g.strokeStyle = '#1a0a08'; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2 * s, y - 34 * s); g.stroke();
    g.lineWidth = 2.5 * s; g.beginPath();
    g.moveTo(x + 1 * s, y - 20 * s); g.lineTo(x - 14 * s, y - 36 * s); g.lineTo(x - 18 * s, y - 34 * s);
    g.moveTo(x + 2 * s, y - 28 * s); g.lineTo(x + 16 * s, y - 44 * s); g.moveTo(x + 2 * s, y - 34 * s); g.lineTo(x - 4 * s, y - 50 * s);
    g.stroke();
  },
  bush(g, x, y, v) {
    const s = 0.8 + v * 0.5;
    shadowAt(g, x + 4, y + 1, 18 * s, 6 * s);
    for (const [px, py, r, c] of [[-8, -6, 9, '#1f4a26'], [7, -6, 9, '#1f4a26'], [0, -11, 10, '#2c6a33'], [-6, -8, 7, '#3c8a3e'], [6, -9, 6, '#3c8a3e']]) blob(g, x + px * s, y + py * s, r * s, c);
    if (v > 0.5) for (let i = 0; i < 4; i++) blob(g, x + (i * 5 - 8) * s, y - (6 + (i % 2) * 6) * s, 1.6 * s, v > 0.75 ? '#ff4a6a' : '#5ab0ff');
  },
  flower(g, x, y, v, th) {
    const pal = th === THEMES.heaven ? ['#ffffff', '#fff0a0', '#ffd0e0'] : th === THEMES.gold ? ['#ffe14d', '#ffffff', '#ffb34d'] : ['#ff8ac8', '#ffe14d', '#ffffff', '#9fb0ff', '#ff6a5a'];
    for (let k = 0; k < 6; k++) {
      const fx = x + Math.cos(k * 1.7 + v * 6) * 11, fy = y + Math.sin(k * 2.3 + v * 6) * 7;
      g.strokeStyle = '#3a7a3a'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(fx, fy + 5); g.lineTo(fx, fy); g.stroke();
      const c = pal[(k + Math.floor(v * 5)) % pal.length];
      g.fillStyle = c;
      for (let p = 0; p < 5; p++) { const a = p * TAU / 5; g.beginPath(); g.arc(fx + Math.cos(a) * 1.9, fy + Math.sin(a) * 1.9, 1.5, 0, TAU); g.fill(); }
      blob(g, fx, fy, 1, '#ffd23f');
    }
  },
  reed(g, x, y, v) {
    g.strokeStyle = '#5a7a3a'; g.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) { const ox = (i - 2) * 3, h = 12 + ((v * 10 + i * 3) % 7); g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + 1, y - h * 0.6, x + ox + (i - 2), y - h); g.stroke(); }
    g.fillStyle = '#6a4a2a'; for (let i = 0; i < 2; i++) { g.beginPath(); g.ellipse(x - 3 + i * 6, y - 15, 1.4, 3.5, 0, 0, TAU); g.fill(); }
  },
  rock(g, x, y, v, th) {
    const s = 0.7 + v * 0.7;
    const c = th === THEMES.tundra ? '#9ab0c0' : th === THEMES.cosmos ? '#4a4a7a' : th === THEMES.heaven ? '#d8d0c0' : '#6b7280';
    shadowAt(g, x + 3, y + 1, 13 * s, 4.5 * s);
    g.fillStyle = c; g.beginPath(); g.moveTo(x - 11 * s, y); g.lineTo(x - 9 * s, y - 8 * s); g.lineTo(x - 2 * s, y - 12 * s); g.lineTo(x + 7 * s, y - 10 * s); g.lineTo(x + 11 * s, y - 2 * s); g.lineTo(x + 9 * s, y + 1); g.closePath(); g.fill();
    g.fillStyle = shade(c, 0.25); g.beginPath(); g.moveTo(x - 8 * s, y - 7 * s); g.lineTo(x - 2 * s, y - 11 * s); g.lineTo(x + 5 * s, y - 9 * s); g.lineTo(x, y - 6 * s); g.closePath(); g.fill();
    g.fillStyle = shade(c, -0.25); g.beginPath(); g.moveTo(x + 7 * s, y - 10 * s); g.lineTo(x + 11 * s, y - 2 * s); g.lineTo(x + 9 * s, y + 1); g.lineTo(x + 4 * s, y - 4 * s); g.closePath(); g.fill();
    if (th === THEMES.forest && v > 0.5) { g.fillStyle = rgba('#4a9a3a', 0.8); g.beginPath(); g.ellipse(x - 3 * s, y - 10 * s, 5 * s, 2 * s, -0.2, 0, TAU); g.fill(); }
    if (th === THEMES.tundra) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x - 2 * s, y - 10.5 * s, 7 * s, 2.4 * s, -0.15, 0, TAU); g.fill(); }
  },
  mushroom(g, x, y, v) {
    for (let i = 0; i < 3; i++) {
      const mx = x + (i - 1) * 6, s = i === 1 ? 1.2 : 0.8;
      g.fillStyle = '#efe4c8'; g.fillRect(mx - 1.5 * s, y - 6 * s, 3 * s, 6 * s);
      g.fillStyle = v < 0.5 ? '#d84a4a' : '#c08a3a'; g.beginPath(); g.ellipse(mx, y - 6 * s, 5 * s, 4 * s, 0, Math.PI, 0); g.fill();
      blob(g, mx - 1.5 * s, y - 8 * s, 0.9 * s, '#ffffff'); blob(g, mx + 2 * s, y - 7.5 * s, 0.7 * s, '#ffffff');
    }
  },
  mushroomGlow(g, x, y, v) {
    const gr = g.createRadialGradient(x, y - 6, 0, x, y - 6, 22); gr.addColorStop(0, 'rgba(90,255,230,0.35)'); gr.addColorStop(1, 'rgba(90,255,230,0)');
    g.fillStyle = gr; g.fillRect(x - 22, y - 28, 44, 44);
    for (let i = 0; i < 3; i++) {
      const mx = x + (i - 1) * 6, s = i === 1 ? 1.3 : 0.8;
      g.fillStyle = '#c8d8e0'; g.fillRect(mx - 1.2 * s, y - 6 * s, 2.4 * s, 6 * s);
      g.fillStyle = v < 0.5 ? '#5affe8' : '#c08aff'; g.beginPath(); g.ellipse(mx, y - 6 * s, 5 * s, 4 * s, 0, Math.PI, 0); g.fill();
    }
  },
  stump(g, x, y) {
    shadowAt(g, x + 4, y + 2, 15, 5, 0.3);
    g.fillStyle = '#5a3a1f'; g.fillRect(x - 11, y - 10, 22, 11);
    g.fillStyle = '#a07a4a'; g.beginPath(); g.ellipse(x, y - 10, 11, 4.5, 0, 0, TAU); g.fill();
    g.strokeStyle = '#6b4a2a'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(x, y - 10, 6, 2.4, 0, 0, TAU); g.stroke();
    g.fillStyle = '#3a8a3a'; g.beginPath(); g.ellipse(x - 8, y - 1, 5, 2.5, 0, 0, TAU); g.fill();
  },
  log(g, x, y, v) {
    shadowAt(g, x + 2, y + 2, 24, 5, 0.25);
    g.save(); g.translate(x, y - 5); g.rotate((v - 0.5) * 0.5);
    g.fillStyle = '#6b4a2a'; g.fillRect(-22, -5, 44, 10);
    g.fillStyle = '#4a3020'; g.fillRect(-22, 2, 44, 3);
    g.fillStyle = '#b08a5a'; g.beginPath(); g.ellipse(22, 0, 3, 5, 0, 0, TAU); g.fill();
    g.fillStyle = '#4a9a3a'; g.beginPath(); g.ellipse(-6, -5, 8, 2.5, 0, 0, TAU); g.fill();
    g.restore();
  },
  pillar(g, x, y, v, th) { DECO_DRAW.ruinpillar(g, x, y, v, th); },
  ruinpillar(g, x, y, v, th) {
    const stone = th === THEMES.heaven ? '#f4f0e4' : th === THEMES.cosmos ? '#5a5a8a' : '#9a98a4';
    const h = v < 0.35 ? 18 + v * 30 : 36 + v * 12;
    shadowAt(g, x + 8, y + 1, 16, 5);
    g.fillStyle = shade(stone, -0.2); g.fillRect(x - 11, y - 6, 22, 7);
    const gr = g.createLinearGradient(x - 8, 0, x + 8, 0); gr.addColorStop(0, shade(stone, 0.15)); gr.addColorStop(0.6, stone); gr.addColorStop(1, shade(stone, -0.3));
    g.fillStyle = gr; g.fillRect(x - 8, y - 6 - h, 16, h);
    g.strokeStyle = rgba('#000000', 0.18); g.lineWidth = 1; for (const fx of [-4, 0, 4]) { g.beginPath(); g.moveTo(x + fx, y - 6 - h + 2); g.lineTo(x + fx, y - 7); g.stroke(); }
    if (v < 0.35) { // 折れた柱
      g.fillStyle = stone; g.beginPath(); g.moveTo(x - 8, y - 6 - h); g.lineTo(x - 3, y - 10 - h); g.lineTo(x + 2, y - 5 - h); g.lineTo(x + 8, y - 9 - h); g.lineTo(x + 8, y - 6 - h); g.closePath(); g.fill();
      g.fillStyle = shade(stone, -0.1); g.save(); g.translate(x + 18, y - 3); g.rotate(0.3); g.fillRect(-7, -5, 16, 9); g.restore();
    } else {
      g.fillStyle = shade(stone, 0.1); g.fillRect(x - 11, y - 12 - h, 22, 7);
      g.fillStyle = shade(stone, -0.15); g.fillRect(x - 11, y - 7 - h, 22, 2);
    }
    g.fillStyle = rgba('#7affd8', 0.55); g.fillRect(x - 2, y - 6 - h * 0.6, 4, 4);
    if (th === THEMES.forest || th === THEMES.ruins) { g.strokeStyle = '#3a8a3a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 8, y - 8); g.quadraticCurveTo(x + 2, y - h * 0.4, x - 6, y - h * 0.8); g.stroke(); }
  },
  statue(g, x, y, v, th) {
    const stone = th === THEMES.heaven ? '#f8f4e8' : '#9a98a4';
    shadowAt(g, x + 6, y + 1, 16, 5);
    g.fillStyle = shade(stone, -0.2); g.fillRect(x - 12, y - 10, 24, 11);
    g.fillStyle = stone; g.beginPath(); g.moveTo(x - 7, y - 10); g.lineTo(x - 5, y - 32); g.lineTo(x + 5, y - 32); g.lineTo(x + 7, y - 10); g.fill();
    blob(g, x, y - 37, 6, stone);
    if (th === THEMES.heaven) { g.fillStyle = rgba('#ffffff', 0.9); g.beginPath(); g.ellipse(x - 10, y - 28, 8, 4, 0.6, 0, TAU); g.ellipse(x + 10, y - 28, 8, 4, -0.6, 0, TAU); g.fill(); }
    else if (v < 0.5) { g.fillStyle = rgba('#000000', 0.3); g.fillRect(x + 1, y - 40, 5, 6); }
  },
  rubble(g, x, y, v, th) {
    const stone = th === THEMES.heaven ? '#ece4d0' : '#8a8a90';
    for (let i = 0; i < 5; i++) {
      const bx = x + Math.cos(i * 2.3 + v * 5) * 10, by = y + Math.sin(i * 1.7 + v * 5) * 5, w = 5 + ((i * 7 + v * 13) % 6);
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(bx - w / 2 + 1, by - 1, w, 4);
      g.fillStyle = shade(stone, (i % 3 - 1) * 0.12); g.fillRect(bx - w / 2, by - w * 0.6, w, w * 0.6);
    }
  },
  goldpile(g, x, y, v) {
    shadowAt(g, x + 2, y + 2, 14, 4, 0.25);
    for (let k = 0; k < 9; k++) {
      const fx = x + Math.cos(k * 2.1 + v * 5) * (k < 4 ? 4 : 9), fy = y - (k < 4 ? 4 : 0) + Math.sin(k * 1.3 + v * 5) * 3;
      g.fillStyle = '#c8901a'; g.beginPath(); g.ellipse(fx, fy + 0.8, 4, 2.6, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffd34f'; g.beginPath(); g.ellipse(fx, fy, 4, 2.6, 0, 0, TAU); g.fill();
      g.fillStyle = '#fff6c0'; g.beginPath(); g.ellipse(fx - 1, fy - 0.8, 1.6, 0.9, 0, 0, TAU); g.fill();
    }
  },
  gem(g, x, y, v) {
    const c = ['#ff3d6e', '#3df5ff', '#b47cff', '#5aff8a'][Math.floor(v * 4)];
    const gr = g.createRadialGradient(x, y - 6, 0, x, y - 6, 14); gr.addColorStop(0, rgba(c, 0.4)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(x - 14, y - 20, 28, 28);
    g.fillStyle = shade(c, -0.3); g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + 6, y - 6); g.lineTo(x, y + 1); g.lineTo(x - 6, y - 6); g.closePath(); g.fill();
    g.fillStyle = c; g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + 6, y - 6); g.lineTo(x, y - 4); g.lineTo(x - 6, y - 6); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(x - 2, y - 11, 2, 3);
  },
  crystal(g, x, y, v, th) {
    const c = th.crystal || (th === THEMES.inferno ? '#ff5a3a' : th === THEMES.cosmos ? (v < 0.5 ? '#ff7af0' : '#7ad8ff') : (v < 0.5 ? '#9a7aff' : '#5ae8ff'));
    const gr = g.createRadialGradient(x, y - 10, 0, x, y - 10, 26); gr.addColorStop(0, rgba(c, 0.35)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(x - 26, y - 36, 52, 52);
    for (const [ox, h, a, w] of [[-7, 16, -0.35, 5], [6, 14, 0.3, 4.5], [0, 26, 0, 6]]) {
      g.save(); g.translate(x + ox, y); g.rotate(a);
      g.fillStyle = shade(c, -0.35); g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, -h); g.lineTo(0, -h - w * 1.4); g.lineTo(w, -h); g.lineTo(w, 0); g.closePath(); g.fill();
      g.fillStyle = c; g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, -h); g.lineTo(0, -h - w * 1.4); g.lineTo(0, 0); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(-w + 1, -h + 2, 1.4, h * 0.6);
      g.restore();
    }
  },
  stalagmite(g, x, y, v) {
    const s = 0.8 + v * 0.6;
    shadowAt(g, x + 4, y + 1, 12 * s, 4 * s);
    g.fillStyle = '#4a4060'; g.beginPath(); g.moveTo(x - 9 * s, y); g.quadraticCurveTo(x - 3 * s, y - 14 * s, x, y - 30 * s); g.quadraticCurveTo(x + 3 * s, y - 14 * s, x + 9 * s, y); g.closePath(); g.fill();
    g.fillStyle = '#6a5a88'; g.beginPath(); g.moveTo(x - 5 * s, y - 2); g.quadraticCurveTo(x - 2 * s, y - 14 * s, x, y - 28 * s); g.lineTo(x - 1 * s, y - 2); g.closePath(); g.fill();
  },
  lavarock(g, x, y, v) {
    const s = 0.7 + v * 0.7;
    const gr = g.createRadialGradient(x, y - 5 * s, 0, x, y - 5 * s, 22 * s); gr.addColorStop(0, 'rgba(255,90,30,0.35)'); gr.addColorStop(1, 'rgba(255,90,30,0)');
    g.fillStyle = gr; g.fillRect(x - 22 * s, y - 27 * s, 44 * s, 44 * s);
    g.fillStyle = '#1a0a08'; g.beginPath(); g.moveTo(x - 12 * s, y); g.lineTo(x - 8 * s, y - 11 * s); g.lineTo(x + 3 * s, y - 14 * s); g.lineTo(x + 12 * s, y - 4 * s); g.lineTo(x + 9 * s, y + 1); g.closePath(); g.fill();
    g.strokeStyle = '#ff7a2a'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x - 6 * s, y - 2); g.lineTo(x - 2 * s, y - 8 * s); g.lineTo(x + 4 * s, y - 10 * s); g.moveTo(x - 2 * s, y - 8 * s); g.lineTo(x + 2 * s, y - 3 * s); g.stroke();
  },
  bones(g, x, y, v) {
    g.strokeStyle = '#e8e0d0'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(x - 10, y - 2); g.lineTo(x + 6, y - 6); g.moveTo(x - 4, y + 2); g.lineTo(x + 10, y - 1); g.stroke();
    blob(g, x + (v - 0.5) * 8, y - 8, 4.5, '#e8e0d0');
    g.fillStyle = '#2a1a1a'; g.fillRect(x + (v - 0.5) * 8 - 2.5, y - 9, 1.8, 1.8); g.fillRect(x + (v - 0.5) * 8 + 0.8, y - 9, 1.8, 1.8);
  },
  ember(g, x, y, v) {
    const gr = g.createRadialGradient(x, y, 0, x, y, 18); gr.addColorStop(0, 'rgba(255,120,40,0.5)'); gr.addColorStop(1, 'rgba(255,60,20,0)');
    g.fillStyle = gr; g.fillRect(x - 18, y - 18, 36, 36);
    g.strokeStyle = '#ffb04a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 12, y + 2); g.lineTo(x - 4, y - 2); g.lineTo(x + 3, y + 3); g.lineTo(x + 11, y - 1 + v * 3); g.stroke();
  },
  icecrystal(g, x, y, v) { DECO_DRAW.crystal(g, x, y, v, { crystal: v < 0.5 ? '#bfefff' : '#8fd8ff' }); },
  snowdrift(g, x, y, v) {
    g.fillStyle = 'rgba(120,150,190,0.25)'; g.beginPath(); g.ellipse(x + 3, y + 1, 22, 6, 0, 0, TAU); g.fill();
    for (const [ox, oy, r] of [[-10, -3, 8], [2, -5, 10], [12, -2, 7]]) blob(g, x + ox, y + oy, r * (0.8 + v * 0.4), '#ffffff');
  },
  cloud(g, x, y, v) {
    g.globalAlpha = 0.75;
    for (const [ox, oy, r] of [[-14, 0, 10], [0, -4, 13], [14, 0, 10], [6, 3, 9], [-6, 3, 9]]) blob(g, x + ox, y + oy, r * (0.8 + v * 0.5), '#ffffff');
    g.globalAlpha = 1;
  },
  star(g, x, y, v) {
    const r = 2 + v * 4, c = v < 0.3 ? '#ff9ff0' : v < 0.6 ? '#9fd0ff' : '#ffffff';
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 3); gr.addColorStop(0, rgba(c, 0.6)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r * 2); g.lineTo(x + r * 0.4, y); g.lineTo(x, y + r * 2); g.lineTo(x - r * 0.4, y); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x - r * 2, y); g.lineTo(x, y + r * 0.4); g.lineTo(x + r * 2, y); g.lineTo(x, y - r * 0.4); g.closePath(); g.fill();
  },
  asteroid(g, x, y, v) {
    const s = 0.7 + v * 0.8;
    shadowAt(g, x + 4, y + 2, 12 * s, 4 * s, 0.5);
    blob(g, x, y - 8 * s, 10 * s, '#5a5a70');
    blob(g, x - 3 * s, y - 11 * s, 5 * s, '#7a7a90');
    blob(g, x + 4 * s, y - 6 * s, 2.5 * s, '#3a3a50'); blob(g, x - 4 * s, y - 4 * s, 1.8 * s, '#3a3a50');
  },
  nebula(g, x, y, v) {
    const c = v < 0.5 ? '#7a3aff' : '#ff3ab0';
    const gr = g.createRadialGradient(x, y, 0, x, y, 70); gr.addColorStop(0, rgba(c, 0.28)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(x - 70, y - 70, 140, 140);
  },
};
