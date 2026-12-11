// =============================================================
// BigNum — 巨大数ライブラリ
//   値 = m × 10^e  (1 <= |m| < 10, もしくは m = 0)
//   e は JS の number（整数）なので 10^(9e15) 程度まで表現可能。
//   Number.MAX_VALUE (≈1.8e308) を超えても破綻しない。
//   すべての演算はイミュータブル（新しい BigNum を返す）。
// =============================================================

const EPS_DIGITS = 17; // 指数差がこれを超える加算は小さい方を無視

export class BigNum {
  constructor(m = 0, e = 0) {
    this.m = m;
    this.e = e;
    this._norm();
  }

  _norm() {
    let m = this.m, e = this.e;
    if (!Number.isFinite(m) || m === 0 || Number.isNaN(e)) {
      if (Number.isNaN(m) || Number.isNaN(e)) { this.m = 0; this.e = 0; return this; }
      if (m === 0) { this.m = 0; this.e = 0; return this; }
      // ±Infinity の m は巨大値として扱う
      this.m = m > 0 ? 9.999999 : -9.999999; this.e = 308 + (Number.isFinite(e) ? e : 0);
      return this;
    }
    if (!Number.isInteger(e)) {
      const fe = Math.floor(e);
      m *= Math.pow(10, e - fe);
      e = fe;
    }
    const a = Math.abs(m);
    if (a >= 10 || a < 1) {
      const d = Math.floor(Math.log10(a));
      m = m / Math.pow(10, d);
      e += d;
      // 浮動小数誤差の補正
      const b = Math.abs(m);
      if (b >= 10) { m /= 10; e += 1; }
      else if (b < 1) { m *= 10; e -= 1; }
    }
    this.m = m; this.e = e;
    return this;
  }

  // ---------- 生成 ----------
  static from(v) {
    if (v instanceof BigNum) return v;
    if (typeof v === 'number') return BigNum.fromNumber(v);
    if (Array.isArray(v)) return new BigNum(Number(v[0]) || 0, Number(v[1]) || 0);
    if (typeof v === 'string') return BigNum.parse(v);
    if (v && typeof v === 'object' && 'm' in v) return new BigNum(Number(v.m) || 0, Number(v.e) || 0);
    return new BigNum(0, 0);
  }
  static fromNumber(n) {
    if (!n || Number.isNaN(n)) return new BigNum(0, 0);
    if (!Number.isFinite(n)) return new BigNum(n > 0 ? 9.999999 : -9.999999, 308);
    return new BigNum(n, 0);
  }
  static fromLog10(l) {
    if (!Number.isFinite(l)) return l > 0 ? new BigNum(1, 9e15) : new BigNum(0, 0);
    const e = Math.floor(l);
    return new BigNum(Math.pow(10, l - e), e);
  }
  static parse(s) {
    s = String(s).trim();
    const m = s.match(/^(-?[\d.]+)e([+-]?\d+(?:\.\d+)?)$/i);
    if (m) return new BigNum(parseFloat(m[1]), parseFloat(m[2]));
    const n = parseFloat(s);
    return BigNum.fromNumber(Number.isFinite(n) ? n : 0);
  }
  static get ZERO() { return new BigNum(0, 0); }
  static get ONE() { return new BigNum(1, 0); }

  clone() { return new BigNum(this.m, this.e); }
  toJSON() { return [Number(this.m.toPrecision(15)), this.e]; }

  // ---------- 判定 ----------
  isZero() { return this.m === 0; }
  sign() { return this.m > 0 ? 1 : this.m < 0 ? -1 : 0; }
  cmp(o) {
    o = BigNum.from(o);
    const sa = this.sign(), sb = o.sign();
    if (sa !== sb) return sa > sb ? 1 : -1;
    if (sa === 0) return 0;
    if (this.e !== o.e) return (this.e > o.e ? 1 : -1) * sa;
    if (this.m === o.m) return 0;
    return this.m > o.m ? 1 : -1;
  }
  gt(o) { return this.cmp(o) > 0; }
  gte(o) { return this.cmp(o) >= 0; }
  lt(o) { return this.cmp(o) < 0; }
  lte(o) { return this.cmp(o) <= 0; }
  eq(o) { return this.cmp(o) === 0; }

  // ---------- 演算 ----------
  add(o) {
    o = BigNum.from(o);
    if (o.m === 0) return this.clone();
    if (this.m === 0) return o.clone();
    const d = this.e - o.e;
    if (d > EPS_DIGITS) return this.clone();
    if (d < -EPS_DIGITS) return o.clone();
    if (d >= 0) return new BigNum(this.m + o.m / Math.pow(10, d), this.e);
    return new BigNum(this.m / Math.pow(10, -d) + o.m, o.e);
  }
  sub(o) { o = BigNum.from(o); return this.add(new BigNum(-o.m, o.e)); }
  mul(o) {
    if (typeof o === 'number') return new BigNum(this.m * o, this.e);
    o = BigNum.from(o);
    return new BigNum(this.m * o.m, this.e + o.e);
  }
  div(o) {
    if (typeof o === 'number') {
      if (o === 0) return new BigNum(this.m >= 0 ? 9.999999 : -9.999999, 9e15);
      return new BigNum(this.m / o, this.e);
    }
    o = BigNum.from(o);
    if (o.m === 0) return new BigNum(this.m >= 0 ? 9.999999 : -9.999999, 9e15);
    return new BigNum(this.m / o.m, this.e - o.e);
  }
  neg() { return new BigNum(-this.m, this.e); }
  abs() { return new BigNum(Math.abs(this.m), this.e); }
  log10() { return this.m <= 0 ? -Infinity : this.e + Math.log10(this.m); }
  pow(p) {
    if (this.m === 0) return p === 0 ? BigNum.ONE : BigNum.ZERO;
    if (this.m < 0) {
      // 整数乗のみ符号を扱う
      const r = this.abs().pow(p);
      return (Number.isInteger(p) && p % 2) ? r.neg() : r;
    }
    return BigNum.fromLog10(this.log10() * p);
  }
  sqrt() { return this.pow(0.5); }
  floor() {
    if (this.e >= 15) return this.clone();
    if (this.e < 0) return this.m < 0 ? new BigNum(-1, 0) : BigNum.ZERO;
    return BigNum.fromNumber(Math.floor(this.toNumber()));
  }
  /** number へ変換（範囲外は ±Infinity / 0） */
  toNumber() {
    if (this.m === 0) return 0;
    if (this.e > 308) return this.m > 0 ? Infinity : -Infinity;
    if (this.e < -323) return 0;
    if (this.e < 300) return this.m * Math.pow(10, this.e);
    return this.m * 1e300 * Math.pow(10, this.e - 300);
  }
  /** 指定スケール 10^s で割った値を number で返す（戦闘内の浮動小数スケール変換用） */
  toScaled(s) {
    if (this.m === 0) return 0;
    const e = this.e - s;
    if (e > 308) return this.m > 0 ? 1e308 : -1e308;
    if (e < -300) return 0;
    return this.m * Math.pow(10, e);
  }

  static max(a, b) { a = BigNum.from(a); b = BigNum.from(b); return a.gte(b) ? a : b; }
  static min(a, b) { a = BigNum.from(a); b = BigNum.from(b); return a.lte(b) ? a : b; }
  static sum(arr) { let r = BigNum.ZERO; for (const x of arr) r = r.add(x); return r; }

  /** 等比数列の和 a * (r^n - 1) / (r - 1)  — 強化コストの一括計算用 */
  static geomSum(a, r, n) {
    a = BigNum.from(a);
    if (n <= 0) return BigNum.ZERO;
    if (Math.abs(r - 1) < 1e-12) return a.mul(n);
    return a.mul(BigNum.fromNumber(r).pow(n).sub(1)).div(r - 1);
  }

  toString() {
    if (this.m === 0) return '0';
    if (this.e < 21 && this.e > -7) return String(this.toNumber());
    return this.m.toFixed(3) + 'e' + this.e;
  }
}

export const B = (v) => BigNum.from(v);
