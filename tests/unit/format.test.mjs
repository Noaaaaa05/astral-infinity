import test from 'node:test';
import assert from 'node:assert/strict';
import { fmt, fmtTime, setNotation } from '../../js/core/format.js';
import { B } from '../../js/core/bignum.js';

test('小さい数はそのまま', () => {
  setNotation('jp');
  assert.equal(fmt(0), '0');
  assert.equal(fmt(42), '42');
  assert.equal(fmt(12.34), '12.3');
  assert.equal(fmt(1234), '1234');
  assert.equal(fmt(9999), '9999');
});

test('日本語単位', () => {
  setNotation('jp');
  assert.equal(fmt(10000), '1万');
  assert.equal(fmt(12345), '1.234万');
  assert.equal(fmt(1e8), '1億');
  assert.equal(fmt(3.5e12), '3.5兆');
  assert.equal(fmt(1e16), '1京');
  assert.equal(fmt(B(1).mul(B(10).pow(64))), '1不可思議');
  assert.ok(fmt(B(10).pow(68)).includes('無量大数'));
  assert.ok(fmt(B(10).pow(500)).includes('無量大数'), '無量大数を超えても表示できる');
  assert.equal(fmt(-25000), '-2.5万');
});

test('指数表記', () => {
  setNotation('sci');
  assert.equal(fmt(1e8), '1.00e8');
  assert.equal(fmt(B(10).pow(1234)), '1.00e1234');
  setNotation('jp');
});

test('時間', () => {
  assert.equal(fmtTime(0), '0:00');
  assert.equal(fmtTime(75), '1:15');
  assert.equal(fmtTime(600), '10:00');
});
