// =============================================================
// 戦闘フィールドの配置物（提供素材 prop/{名前}）
//   ワールド座標の区画（320×320）ごとに、ハッシュで決まった位置へ配置する（毎回同じ配置）。
//   ・立ち物（木・岩・柱…）は FieldProps.collect でカメラ内だけを取り出し、キャラと Y 順に描く
//   ・地面の装飾（草・花・水たまり…）は background.js の地面キャッシュへ焼き込む
//   当たり判定は持たない（見た目のみ）。開始地点の周囲は空けておく。
// =============================================================
import { hash2 } from '../core/rng.js';

export const CELL = 320;
const SAFE = 120;
const GRID = 3;

const tables = new WeakMap();
function table(list) {
  let t = tables.get(list);
  if (t) return t;
  let sum = 0;
  t = list.map(([name, w, size]) => { sum += w; return [name, sum, size]; });
  for (const e of t) e[1] /= sum;
  tables.set(list, t);
  return t;
}
function pick(t, r) { for (const e of t) if (r < e[1]) return e; return t[t.length - 1]; }
function seedOf(art, kind) { let s = kind === 'tall' ? 17 : 29; for (let i = 0; i < art.key.length; i++) s = (s * 31 + art.key.charCodeAt(i)) | 0; return s; }

/** 1 区画の配置物 [{ x, y, name, size, flip, v }]（x,y はワールド座標。y は足元） */
export function chunkProps(art, cx, cy, kind) {
  const list = kind === 'tall' ? art.tall : art.flat;
  const n = kind === 'tall' ? art.tallN : art.flatN;
  if (!list || !list.length || !n) return [];
  const seed = seedOf(art, kind);
  const t = table(list);
  const out = [];
  const cells = kind === 'tall' ? GRID * GRID : 16;
  const side = kind === 'tall' ? GRID : 4;
  const p = n / cells;
  const H = (i, k) => hash2(cx * 131 + i * 7 + k * 1013, cy * 71 - i * 3 + k * 389, seed);
  for (let i = 0; i < cells; i++) {
    if (H(i, 0) >= p) continue;
    const gx = i % side, gy = Math.floor(i / side);
    const x = cx * CELL + (gx + 0.15 + 0.7 * H(i, 1)) * CELL / side;
    const y = cy * CELL + (gy + 0.15 + 0.7 * H(i, 2)) * CELL / side;
    if (Math.abs(x) < SAFE && Math.abs(y) < SAFE) continue;
    const e = pick(t, H(i, 3));
    out.push({ x, y, name: e[0], size: e[2] * (0.85 + 0.3 * H(i, 4)), flip: H(i, 5) < 0.5, v: H(i, 6) });
  }
  return out;
}

export class FieldProps {
  constructor() { this.cache = new Map(); this.art = null; this.key = ''; }
  setArt(art) {
    if (!art || art.key === this.key) return;
    this.key = art.key; this.art = art; this.cache.clear();
  }
  chunk(cx, cy) {
    const k = cx + ',' + cy;
    let c = this.cache.get(k);
    if (!c) {
      c = chunkProps(this.art, cx, cy, 'tall');
      this.cache.set(k, c);
      if (this.cache.size > 80) this.cache.delete(this.cache.keys().next().value);
    }
    return c;
  }
  /** 範囲内の立ち物を out に追加（大きさ分の余白を含めて判定＝画面外は描かない） */
  collect(x0, y0, x1, y1, out) {
    if (!this.art) return out;
    const m = 160;
    const c0 = Math.floor((x0 - m) / CELL), c1 = Math.floor((x1 + m) / CELL);
    const r0 = Math.floor((y0 - m) / CELL), r1 = Math.floor((y1 + m) / CELL);
    for (let cx = c0; cx <= c1; cx++) {
      for (let cy = r0; cy <= r1; cy++) {
        for (const p of this.chunk(cx, cy)) {
          if (p.x + p.size < x0 || p.x - p.size > x1 || p.y - p.size * 1.2 > y1 || p.y < y0 - 10) continue;
          out.push(p);
        }
      }
    }
    return out;
  }
}
