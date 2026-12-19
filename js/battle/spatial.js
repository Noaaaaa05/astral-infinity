// =============================================================
// 空間ハッシュグリッド：大量の敵との衝突判定を O(近傍) にする
// =============================================================
export class Grid {
  constructor(cell = 96) {
    this.cell = cell;
    this.map = new Map();
    this.used = [];
  }
  _key(cx, cy) { return (cx + 32768) * 65536 + (cy + 32768); }
  clear() {
    for (let i = 0; i < this.used.length; i++) this.used[i].length = 0;
    this.used.length = 0;
    if (this.map.size > 6000) this.map.clear();
  }
  insert(e) {
    const k = this._key(Math.floor(e.x / this.cell), Math.floor(e.y / this.cell));
    let a = this.map.get(k);
    if (!a) { a = []; this.map.set(k, a); }
    if (a.length === 0) this.used.push(a);
    a.push(e);
  }
  /** (x,y) から半径 r 内のセルに含まれる要素を out へ（距離判定は呼び出し側） */
  query(x, y, r, out) {
    out.length = 0;
    const c = this.cell;
    const x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    const y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const a = this.map.get(this._key(cx, cy));
        if (a) for (let i = 0; i < a.length; i++) out.push(a[i]);
      }
    }
    return out;
  }
}
