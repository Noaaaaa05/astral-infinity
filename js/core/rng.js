// =============================================================
// 乱数（シード付き mulberry32）。テスト時は固定シードを注入できる。
// =============================================================

export function makeRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  const f = function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)); // 両端含む
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  f.weighted = (items, wf) => {
    let total = 0;
    for (const it of items) total += wf(it);
    let r = f() * total;
    for (const it of items) { r -= wf(it); if (r < 0) return it; }
    return items[items.length - 1];
  };
  f.shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  };
  f.getState = () => a;
  return f;
}

export function randomSeed() {
  try {
    if (globalThis.crypto && globalThis.crypto.getRandomValues) {
      const u = new Uint32Array(1); globalThis.crypto.getRandomValues(u); return u[0];
    }
  } catch (e) { /* ignore */ }
  return (Math.random() * 4294967296) >>> 0;
}

export const rng = makeRng(randomSeed());

/** 文字列から 32bit ハッシュ（cyrb53 の下位） */
export function hashStr(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0));
}

/** 座標ハッシュ（背景の決定論的配置用） */
export function hash2(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
