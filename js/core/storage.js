// =============================================================
// セーブシステム
//  - localStorage に JSON 保存（本体 + 1世代バックアップ）
//  - チェックサム（cyrb53）で破損検知 → バックアップから自動復旧
//  - バージョン番号付き。migrate() で旧データを最新形式へ変換
//  - 書き出し / 読み込み（Base64 テキスト）
// =============================================================
import { hashStr } from './rng.js';

export const SAVE_KEY = 'astral_infinity_save';
export const BACKUP_KEY = 'astral_infinity_save_bak';
export const SAVE_VERSION = 1;
const MAGIC = 'AIv1';

function getStore(store) {
  if (store) return store;
  try { if (globalThis.localStorage) return globalThis.localStorage; } catch (e) { /* Safari private mode 等 */ }
  return memoryStore();
}
let _mem = null;
function memoryStore() {
  if (!_mem) {
    const m = new Map();
    _mem = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  }
  return _mem;
}

export function checksum(str) { return hashStr(str, 7).toString(36); }

export function packState(state) {
  const data = JSON.stringify(state);
  return JSON.stringify({ magic: MAGIC, v: state.version || SAVE_VERSION, t: Date.now(), sum: checksum(data), data });
}

/** パック済み文字列を検証してオブジェクトを返す（失敗時 null） */
export function unpack(str) {
  if (!str) return null;
  try {
    const p = JSON.parse(str);
    if (!p || p.magic !== MAGIC || typeof p.data !== 'string') return null;
    if (checksum(p.data) !== p.sum) return null;
    const st = JSON.parse(p.data);
    if (!st || typeof st !== 'object') return null;
    return st;
  } catch (e) {
    return null;
  }
}

/**
 * 保存。直前の正常なセーブをバックアップへ退避してから本体を書き込む。
 * @returns {{ok: boolean, error?: string}}
 */
export function saveState(state, store) {
  const s = getStore(store);
  try {
    state.lastSaveAt = Date.now();
    const packed = packState(state);
    const prev = s.getItem(SAVE_KEY);
    if (prev && unpack(prev)) s.setItem(BACKUP_KEY, prev);
    s.setItem(SAVE_KEY, packed);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
}

/**
 * 読み込み。本体が壊れていればバックアップを試す。
 * @returns {{state: object|null, source: 'main'|'backup'|'none', corrupted: boolean}}
 */
export function loadState(migrate, store) {
  const s = getStore(store);
  let raw = null, corrupted = false;
  try { raw = s.getItem(SAVE_KEY); } catch (e) { raw = null; }
  let st = unpack(raw);
  if (st) return { state: migrate ? migrate(st) : st, source: 'main', corrupted: false };
  if (raw) corrupted = true;
  let bak = null;
  try { bak = s.getItem(BACKUP_KEY); } catch (e) { bak = null; }
  st = unpack(bak);
  if (st) return { state: migrate ? migrate(st) : st, source: 'backup', corrupted };
  return { state: null, source: 'none', corrupted: corrupted || !!bak };
}

export function clearSave(store) {
  const s = getStore(store);
  try { s.removeItem(SAVE_KEY); s.removeItem(BACKUP_KEY); } catch (e) { /* ignore */ }
}

// ---- 書き出し / 読み込み（UTF-8 安全な Base64） ----
function b64encode(str) {
  if (typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  return Buffer.from(str, 'utf8').toString('base64');
}
function b64decode(b64) {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(b64, 'base64').toString('utf8');
}

export function exportSave(state) {
  return 'ASTRAL-INFINITY-SAVE:' + b64encode(packState(state));
}

/** @returns {{ok: boolean, state?: object, error?: string}} */
export function importSave(text, migrate) {
  try {
    let t = String(text || '').trim();
    if (t.startsWith('ASTRAL-INFINITY-SAVE:')) t = t.slice('ASTRAL-INFINITY-SAVE:'.length);
    t = t.replace(/\s+/g, '');
    const st = unpack(b64decode(t));
    if (!st) return { ok: false, error: 'セーブデータが壊れているか、形式が正しくありません。' };
    return { ok: true, state: migrate ? migrate(st) : st };
  } catch (e) {
    return { ok: false, error: 'セーブデータを読み込めませんでした。' };
  }
}
