import test from 'node:test';
import assert from 'node:assert/strict';
import { BigNum, B } from '../../js/core/bignum.js';

test('基本演算', () => {
  assert.equal(B(1500).add(500).toNumber(), 2000);
  assert.equal(B(1500).sub(2000).toNumber(), -500);
  assert.equal(B(12).mul(12).toNumber(), 144);
  assert.equal(B(1000).div(8).toNumber(), 125);
  assert.equal(B(7.9).floor().toNumber(), 7);
});

test('比較', () => {
  assert.ok(B(1e20).gt(B(9e19)));
  assert.ok(B(5).gte(5));
  assert.ok(B(-3).lt(0));
  assert.ok(B(0).isZero());
  assert.ok(B(1e300).mul(1e300).gt(B(1e300)), 'Number の上限を超えても比較できる');
});

test('Number の範囲を超える巨大数', () => {
  const huge = B(1e300).mul(1e300).mul(1e300); // 1e900
  assert.equal(huge.e, 900);
  assert.ok(Math.abs(huge.m - 1) < 1e-9);
  const p = B(10).pow(10000);
  assert.equal(p.e, 10000);
  assert.equal(huge.toNumber(), Infinity);
  // 巨大数同士の加算で小さい方は無視される
  assert.equal(huge.add(1).e, 900);
});

test('JSON 往復（セーブ形式）', () => {
  const a = B(123456789).mul(1e50);
  const back = BigNum.from(JSON.parse(JSON.stringify(a)));
  assert.ok(back.eq(a));
  assert.deepEqual(BigNum.from([5, 2]).toNumber(), 500);
});

test('正規化と不正値', () => {
  const x = new BigNum(1234, 0);
  assert.ok(x.m >= 1 && x.m < 10);
  assert.equal(x.e, 3);
  // 不正値はゼロとして扱い、セーブを汚染しない
  assert.ok(BigNum.from(NaN).isZero());
  assert.ok(BigNum.from(undefined).isZero());
  assert.ok(BigNum.from('abc').isZero());
  assert.ok(Number.isFinite(BigNum.from(Infinity).m), '無限大も有限の仮数で保持');
});

test('等比級数の和', () => {
  // 1 + 2 + 4 + ... + 2^9 = 1023
  assert.equal(Math.round(BigNum.geomSum(1, 2, 10).toNumber()), 1023);
});
