import { describe, it, expect } from 'vitest';
import { computePoints, roundUpFu } from '../src/core/score';

describe('点数計算(computePoints)', () => {
  it('1翻30符 子ロン = 1000', () => {
    expect(computePoints(1, 30, false, false).total).toBe(1000);
  });
  it('2翻30符 子ロン = 2000', () => {
    expect(computePoints(2, 30, false, false).total).toBe(2000);
  });
  it('3翻30符 親ロン = 5800', () => {
    expect(computePoints(3, 30, true, false).total).toBe(5800);
  });
  it('4翻30符 子ロン = 7700', () => {
    expect(computePoints(4, 30, false, false).total).toBe(7700);
  });
  it('4翻40符 子ロン = 満貫8000', () => {
    const r = computePoints(4, 40, false, false);
    expect(r.total).toBe(8000);
    expect(r.limitName).toBe('満貫');
  });
  it('2翻25符 子ロン = 1600(七対子)', () => {
    expect(computePoints(2, 25, false, false).total).toBe(1600);
  });
  it('3翻25符 子ツモ = 800/1600', () => {
    const r = computePoints(3, 25, false, true);
    expect(r.payments.fromDealer).toBe(1600);
    expect(r.payments.fromNonDealer).toBe(800);
    expect(r.total).toBe(3200);
  });
  it('4翻20符 子ツモ = 1300/2600(ピンフツモ)', () => {
    const r = computePoints(4, 20, false, true);
    expect(r.payments.fromDealer).toBe(2600);
    expect(r.payments.fromNonDealer).toBe(1300);
    expect(r.total).toBe(5200);
  });
  it('5翻は満貫', () => {
    const r = computePoints(5, 30, false, false);
    expect(r.total).toBe(8000);
    expect(r.limitName).toBe('満貫');
  });
  it('6翻 = 跳満(親ツモ 6000オール)', () => {
    const r = computePoints(6, 30, true, true);
    expect(r.payments.fromNonDealer).toBe(6000);
    expect(r.total).toBe(18000);
    expect(r.limitName).toBe('跳満');
  });
  it('8翻 = 倍満', () => {
    expect(computePoints(8, 30, false, false).total).toBe(16000);
  });
  it('11翻 = 三倍満', () => {
    expect(computePoints(11, 30, false, false).total).toBe(24000);
  });
  it('13翻 = 数え役満', () => {
    const r = computePoints(13, 30, false, false);
    expect(r.total).toBe(32000);
    expect(r.limitName).toBe('数え役満');
  });
  it('役満 子ロン = 32000 / 親ロン = 48000', () => {
    expect(computePoints(0, 0, false, false, 1).total).toBe(32000);
    expect(computePoints(0, 0, true, false, 1).total).toBe(48000);
  });
  it('2倍役満 = 64000', () => {
    expect(computePoints(0, 0, false, false, 2).total).toBe(64000);
  });
  it('親ツモは全員同額', () => {
    const r = computePoints(1, 30, true, true);
    expect(r.payments.fromNonDealer).toBe(500);
    expect(r.total).toBe(1500);
  });
});

describe('符の切り上げ', () => {
  it('10符単位に切り上げ', () => {
    expect(roundUpFu(32)).toBe(40);
    expect(roundUpFu(30)).toBe(30);
    expect(roundUpFu(22)).toBe(30);
  });
});
