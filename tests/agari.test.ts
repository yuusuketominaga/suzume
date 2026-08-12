import { describe, it, expect } from 'vitest';
import { parseTiles, toCounts } from '../src/core/tiles';
import { isAgari, isChiitoi, isKokushi, isStandardAgari, decomposeStandard, allDecompositions } from '../src/core/agari';

const c = (s: string) => toCounts(parseTiles(s));

describe('標準形の和了判定(14枚)', () => {
  const winning = [
    '123m456p789s11122z',
    '123456789m11122z',
    '112233m123p11222z', // 一盃口形
    '111222333m44455p',
    '123m456m789m123p11s',
    '111222333444m55m', // 清一色
    '234m234p234s55666z',
    '999m111p111s11z777z',
    '123m789m123p789p11z',
    '22334455667788m', // 二盃口(タンヤオ形)
  ];
  for (const hand of winning) {
    it(`和了形: ${hand}`, () => {
      expect(parseTiles(hand)).toHaveLength(14);
      expect(isStandardAgari(c(hand))).toBe(true);
    });
  }

  const notWinning = [
    '123m456p789s11123z',
    '123m456p789s1234z1z',
    '111m222p333s4455z', // 13枚は和了形でない
    '123m456p78s11z1122z',
    '119m456p789s11122z',
  ];
  for (const hand of notWinning) {
    it(`和了形でない: ${hand}`, () => {
      expect(isStandardAgari(c(hand))).toBe(false);
    });
  }
});

describe('七対子', () => {
  it('7種の対子で成立', () => {
    expect(isChiitoi(c('1122m3344p5566s77z'))).toBe(true);
  });
  it('同一牌4枚は2対子と数えない', () => {
    expect(isChiitoi(c('1111m3344p5566s77z'))).toBe(false);
  });
  it('対子6つ+2枚では不成立', () => {
    expect(isChiitoi(c('1122m3344p5566s78s'))).toBe(false);
  });
});

describe('国士無双', () => {
  it('13種+1枚重複で成立', () => {
    expect(isKokushi(c('119m19p19s1234567z'))).toBe(true);
    expect(isKokushi(c('19m19p19s12345677z'))).toBe(true);
  });
  it('么九牌以外を含むと不成立', () => {
    expect(isKokushi(c('129m19p19s123456z'))).toBe(false);
  });
  it('対子がないと不成立(13種のみ13枚は14枚でない)', () => {
    expect(isKokushi(c('19m19p19s1234567z'))).toBe(false);
  });
});

describe('isAgari 総合', () => {
  it('標準形・七対子・国士すべて判定', () => {
    expect(isAgari(c('123m456p789s11122z'))).toBe(true);
    expect(isAgari(c('1122m3344p5566s77z'))).toBe(true);
    expect(isAgari(c('119m19p19s1234567z'))).toBe(true);
    expect(isAgari(c('123m456p789s11134z'))).toBe(false);
  });
  it('副露ありは門前部分のみで判定', () => {
    // 副露2つ(6枚) → 門前8枚で 2面子+雀頭
    expect(isAgari(c('123m456p11z'), 2)).toBe(true);
    expect(isAgari(c('123m456p12z'), 2)).toBe(false);
  });
});

describe('decomposeStandard', () => {
  it('複数分解を列挙(111222333 は刻子×3 と 順子×3)', () => {
    const decomps = decomposeStandard(c('111222333m44455p'));
    // 刻子3つ / 順子(123)×3 の両解釈
    expect(decomps.length).toBeGreaterThanOrEqual(2);
  });
  it('分解の面子数は 4 - meldCount', () => {
    const decomps = decomposeStandard(c('123m456p11z'), 2);
    expect(decomps.length).toBeGreaterThanOrEqual(1);
    expect(decomps[0].sets).toHaveLength(2);
  });
  it('allDecompositions は七対子・二盃口の両取りを列挙', () => {
    const both = allDecompositions(parseTiles('22334455667788m'), []);
    const kinds = both.map((d) => d.kind);
    expect(kinds).toContain('standard');
    expect(kinds).toContain('chiitoi');
  });
});
