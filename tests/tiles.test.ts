import { describe, it, expect } from 'vitest';
import {
  parseTiles, tilesToString, tileName, tileReading, toCounts, doraFromIndicator,
  isTerminal, isHonor, isYaochuu, isDragon, suitOf, numOf, allTiles, windTile,
} from '../src/core/tiles';

describe('parseTiles / tilesToString', () => {
  it('基本形をパースできる', () => {
    const t = parseTiles('123m456p789s1122z');
    expect(t).toHaveLength(13);
    expect(tilesToString(t)).toBe('123m456p789s1122z');
  });
  it('順不同でもソートされて出力', () => {
    expect(tilesToString(parseTiles('9m1m5p3z1z'))).toBe('19m5p13z');
  });
  it('不正入力はエラー', () => {
    expect(() => parseTiles('8z')).toThrow();
    expect(() => parseTiles('123')).toThrow();
    expect(() => parseTiles('1x')).toThrow();
  });
});

describe('牌の属性', () => {
  it('スーツと数字', () => {
    const [t] = parseTiles('5p');
    expect(suitOf(t)).toBe('p');
    expect(numOf(t)).toBe(5);
  });
  it('么九牌の判定', () => {
    expect(isTerminal(parseTiles('1m')[0])).toBe(true);
    expect(isTerminal(parseTiles('9s')[0])).toBe(true);
    expect(isTerminal(parseTiles('5m')[0])).toBe(false);
    expect(isTerminal(parseTiles('1z')[0])).toBe(false); // 字牌は老頭牌ではない
    expect(isHonor(parseTiles('7z')[0])).toBe(true);
    expect(isYaochuu(parseTiles('1z')[0])).toBe(true);
    expect(isYaochuu(parseTiles('2s')[0])).toBe(false);
    expect(isDragon(parseTiles('5z')[0])).toBe(true);
    expect(isDragon(parseTiles('4z')[0])).toBe(false);
  });
  it('表示名とふりがな', () => {
    expect(tileName(parseTiles('5m')[0])).toBe('5萬');
    expect(tileName(parseTiles('1z')[0])).toBe('東');
    expect(tileName(parseTiles('6z')[0])).toBe('發');
    expect(tileReading(parseTiles('5m')[0])).toBe('ウーワン');
    expect(tileReading(parseTiles('7z')[0])).toBe('チュン');
  });
});

describe('ドラ', () => {
  it('数牌: 表示牌の次', () => {
    expect(doraFromIndicator(parseTiles('3m')[0])).toBe(parseTiles('4m')[0]);
    expect(doraFromIndicator(parseTiles('9p')[0])).toBe(parseTiles('1p')[0]);
  });
  it('風牌: 東→南→西→北→東', () => {
    expect(doraFromIndicator(parseTiles('1z')[0])).toBe(parseTiles('2z')[0]);
    expect(doraFromIndicator(parseTiles('4z')[0])).toBe(parseTiles('1z')[0]);
  });
  it('三元牌: 白→發→中→白', () => {
    expect(doraFromIndicator(parseTiles('5z')[0])).toBe(parseTiles('6z')[0]);
    expect(doraFromIndicator(parseTiles('7z')[0])).toBe(parseTiles('5z')[0]);
  });
});

describe('その他', () => {
  it('全136枚', () => {
    const all = allTiles();
    expect(all).toHaveLength(136);
    const c = toCounts(all);
    for (let t = 0; t < 34; t++) expect(c[t]).toBe(4);
  });
  it('風→牌', () => {
    expect(tileName(windTile(0))).toBe('東');
    expect(tileName(windTile(3))).toBe('北');
  });
});
