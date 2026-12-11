// iPhone Safari（iOS 15 以降）で動かない API・CSS を使っていないかの静的チェック
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
function files(dir, ext) {
  const out = [];
  for (const f of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) out.push(...files(p, ext));
    else if (f.name.endsWith(ext)) out.push(p);
  }
  return out;
}
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

const JS_BANNED = [
  [/\bstructuredClone\s*\(/, 'structuredClone（iOS 15.4+）'],
  [/\.at\(\s*-?\d/, 'Array.prototype.at（iOS 15.4+）'],
  [/\.findLast(Index)?\(/, 'findLast（iOS 15.4+）'],
  [/\bObject\.hasOwn\(/, 'Object.hasOwn（iOS 15.4+）'],
  [/\(\?<[=!]/, '正規表現の後読み（iOS 16.4+）'],
  [/\bstatic\s*\{/, 'class static ブロック（iOS 16.4+）'],
  [/\.toSorted\(|\.toReversed\(|\.with\(\d/, '配列の非破壊メソッド（iOS 16+）'],
  [/AbortSignal\.timeout/, 'AbortSignal.timeout（iOS 16+）'],
  [/\.replaceAll\(/, null], // iOS 13.1+ なので許可（一覧のため記載）
];

test('JS：iOS 15 で未対応の構文・API を使っていない', () => {
  const bad = [];
  for (const f of files('js', '.js')) {
    const src = strip(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    for (const [re, label] of JS_BANNED) if (label && re.test(src)) bad.push(`${f}: ${label}`);
  }
  assert.deepEqual(bad, []);
});

test('CSS：backdrop-filter には -webkit- 接頭辞を併記', () => {
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  const rules = css.split('}');
  const bad = rules.filter((r) => /[^-]backdrop-filter\s*:/.test(r) && !/-webkit-backdrop-filter\s*:/.test(r));
  assert.equal(bad.length, 0, bad.map((r) => r.trim().slice(0, 80)).join('\n'));
});

test('CSS：color-mix（iOS 16.2+）にはフォールバックがある', () => {
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  if (css.includes('color-mix(')) assert.ok(/@supports not \(color: color-mix/.test(css), '@supports フォールバック');
});

test('CSS：:has()（iOS 15.4+）や dvh を使っていない', () => {
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.ok(!/:has\(/.test(css), ':has');
  assert.ok(!/\d(dvh|svh|lvh)\b/.test(css), 'dvh/svh/lvh');
});

test('HTML：GitHub Pages 用の相対パス・必須ファイル', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(!m[1].startsWith('/') || m[1].startsWith('//'), '絶対パス: ' + m[1]);
  for (const f of ['.nojekyll', 'README.md', 'index.html', 'manifest.webmanifest', 'assets/icon-180.png', 'assets/icon-512.png']) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  assert.ok(/viewport-fit=cover/.test(html) && /user-scalable=no/.test(html), 'viewport 設定');
  // JS の import もすべて相対パス
  for (const f of files('js', '.js')) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of src.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)) {
      assert.ok(m[1].startsWith('./') || m[1].startsWith('../'), `${f}: ${m[1]}`);
      assert.ok(fs.existsSync(path.join(ROOT, path.dirname(f), m[1])), `${f}: 存在しない import ${m[1]}`);
    }
  }
});
