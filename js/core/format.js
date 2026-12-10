// =============================================================
// 数値表記（日本語単位：万・億・兆・京・垓・秭・穣・溝・澗・正・載・極・
//   恒河沙・阿僧祇・那由他・不可思議・無量大数、それ以上は 無量大数^n）
// =============================================================
import { BigNum } from './bignum.js';

export const JP_UNITS = ['', '万', '億', '兆', '京', '垓', '秭', '穣', '溝', '澗', '正', '載', '極',
  '恒河沙', '阿僧祇', '那由他', '不可思議', '無量大数'];

const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const sup = (n) => String(n).split('').map((c) => SUP[c] || c).join('');

let notation = 'jp';
export function setNotation(n) { notation = n === 'sci' ? 'sci' : 'jp'; }
export function getNotation() { return notation; }

function sig4(v) {
  // v in [1, 10000)
  if (v >= 1000) return String(Math.floor(v));
  if (v >= 100) return trimZeros((Math.floor(v * 10) / 10).toFixed(1));
  if (v >= 10) return trimZeros((Math.floor(v * 100) / 100).toFixed(2));
  return trimZeros((Math.floor(v * 1000) / 1000).toFixed(3));
}
function trimZeros(s) { return s.indexOf('.') >= 0 ? s.replace(/\.?0+$/, '') : s; }

/** 0 <= e < 68 の範囲を日本語単位で（mantissa m、指数 e） */
function jpSmall(m, e) {
  if (e < 4) {
    const v = m * Math.pow(10, e);
    return v >= 100 ? String(Math.floor(v)) : trimZeros((Math.floor(v * 10) / 10).toFixed(1));
  }
  const u = Math.floor(e / 4);
  const v = m * Math.pow(10, e - u * 4);
  return sig4(v) + JP_UNITS[u];
}

/**
 * 数値を表示用文字列へ。number / BigNum / [m,e] を受け付ける。
 * @param {*} x
 * @param {{notation?: 'jp'|'sci', int?: boolean}} [opt]
 */
export function fmt(x, opt) {
  const mode = (opt && opt.notation) || notation;
  let b;
  if (typeof x === 'number') {
    if (!Number.isFinite(x)) b = BigNum.fromNumber(x);
    else {
      const a = Math.abs(x);
      if (a < 10000) {
        const s = a >= 100 || (opt && opt.int) ? String(Math.floor(a)) : trimZeros((Math.floor(a * 10) / 10).toFixed(1));
        return (x < 0 ? '-' : '') + s;
      }
      b = BigNum.fromNumber(x);
    }
  } else b = BigNum.from(x);
  if (b.m === 0) return '0';
  const neg = b.m < 0;
  const m = Math.abs(b.m), e = b.e;
  let out;
  if (e < 0) out = trimZeros((m * Math.pow(10, e)).toFixed(2));
  else if (mode === 'sci') out = e < 6 ? String(Math.floor(m * Math.pow(10, e))) : m.toFixed(2) + 'e' + e;
  else if (e < 68) out = jpSmall(m, e);
  else {
    const k = Math.floor(e / 68);
    if (k > 9999) out = m.toFixed(2) + 'e' + e;
    else {
      const r = e - k * 68;
      out = jpSmall(m, r) + '無量大数' + (k > 1 ? sup(k) : '');
    }
  }
  return (neg ? '-' : '') + out;
}

/** 戦闘内スケール済み値（v × 10^scale）の表示 */
export function fmtScaled(v, scale) {
  if (!scale) return fmt(v, { int: true });
  return fmt(new BigNum(v, scale));
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}

export function fmtPct(v, digits = 1) {
  return trimZeros((v * 100).toFixed(digits)) + '%';
}

export function fmtInt(n) {
  return Math.floor(n).toLocaleString('ja-JP');
}
